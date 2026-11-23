<script lang="ts">
  import './admin.css'
  import { auth, logout, openAuth, restore } from '../../lib/auth.svelte'
  import { ADMIN_TABS, adminTabFromHash, adminTabHash, authFailure, isAdminHash, isAdminRole, type AdminTab } from '../../lib/admin'
  import { adminApi, type AdminStats, type Id } from '../../lib/adminApi'
  import { radioStep } from '../../lib/themeRadio'
  import { fadeOnly } from '../../lib/motion'
  import ModeNotice from '../ModeNotice.svelte'
  import AdminModeration from './AdminModeration.svelte'
  import AdminUsers from './AdminUsers.svelte'
  import AdminTexts from './AdminTexts.svelte'
  import AdminCategories from './AdminCategories.svelte'
  import UserResultsDialog from './UserResultsDialog.svelte'

  let tab = $state<AdminTab>(adminTabFromHash(location.hash))
  /** Сервер ответил 403: прав нет (например, их сняли в другой вкладке). */
  let forbidden = $state(false)

  const isAdmin = $derived(isAdminRole(auth.user?.role))
  /** Сессия восстанавливается: токен есть, пользователь ещё не известен. */
  const checking = $derived(!!auth.token && !auth.user)

  // Пользователь сменился — снова пробуем показать панель.
  $effect(() => {
    void auth.user
    forbidden = false
  })

  // Восстановление сессии затянулось (сервер недоступен) — даём повторить, а не крутим загрузку вечно.
  let checkSlow = $state(false)
  $effect(() => {
    checkSlow = false
    if (!checking) return
    const t = setTimeout(() => (checkSlow = true), 5000)
    return () => clearTimeout(t)
  })

  /** Общая реакция на ошибку запроса: 401 — выход, 403 — «доступ только для администраторов». true — обработано. */
  function guard(e: unknown): boolean {
    const kind = authFailure(e)
    if (kind === 'logout') {
      logout()
      return true
    }
    if (kind === 'forbidden') {
      forbidden = true
      return true
    }
    return false
  }

  // ---- счётчики ----
  let stats = $state<AdminStats | null>(null)
  let statsVer = $state(0)

  $effect(() => {
    void statsVer
    if (!isAdmin || forbidden) return
    const ctrl = new AbortController()
    adminApi
      .stats(ctrl.signal)
      .then((s) => {
        if (!ctrl.signal.aborted && s && typeof s === 'object') stats = s
      })
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) guard(e)
      })
    return () => ctrl.abort()
  })

  function changed() {
    statsVer++
  }

  const counters = $derived(
    stats
      ? [
          { label: 'Пользователи', value: stats.users },
          { label: 'Заблокировано', value: stats.blockedUsers },
          { label: 'Результатов сегодня', value: stats.resultsToday },
          { label: 'Текстов', value: stats.texts, note: `${stats.publishedTexts} опубл.` },
        ]
      : [],
  )

  // ---- вкладки ----
  const tabButtons: Partial<Record<AdminTab, HTMLButtonElement>> = $state({})
  let plateX = $state(0)
  let plateW = $state(0)
  let trackW = $state(0)
  let plateReady = $state(false)

  $effect(() => {
    void trackW
    const el = tabButtons[tab]
    if (!el) return
    plateX = el.offsetLeft
    plateW = el.offsetWidth
    if (!plateReady) requestAnimationFrame(() => (plateReady = true))
  })

  function selectTab(t: AdminTab, focus = false) {
    tab = t
    history.replaceState(null, '', adminTabHash(t))
    if (focus) queueMicrotask(() => tabButtons[t]?.focus())
  }

  function onTabKey(e: KeyboardEvent) {
    const ids = ADMIN_TABS.map((t) => t.id)
    const next = radioStep(e.key, ids.indexOf(tab), ids.length)
    if (next === null || e.key === 'ArrowUp' || e.key === 'ArrowDown') return
    e.preventDefault()
    selectTab(ids[next], true)
  }

  function onHash() {
    if (isAdminHash(location.hash)) tab = adminTabFromHash(location.hash)
  }

  // ---- результаты пользователя (открываются из «Проверки» и «Пользователей») ----
  let resultsOf = $state<{ id: Id; username: string } | null>(null)
  /** Номер изменения из окна результатов: вкладка «Проверка» перезагружает список. */
  let resultsChanged = $state(0)
  let dialogChanged = false
</script>

<svelte:window onhashchange={onHash} />

<div class="page admin h-full overflow-y-auto">
  <section class="wrap mx-auto w-full max-w-[1080px] pb-10" aria-labelledby="admin-title">
    {#if !auth.token}
      <h1 id="admin-title" class="sr-only">Панель администратора</h1>
      <ModeNotice
        title="Доступ только для администраторов"
        text="Войдите под учётной записью администратора."
        action="Войти"
        haspopup
        onaction={() => openAuth('login')}
      />
    {:else if checking}
      <h1 id="admin-title" class="sr-only">Панель администратора</h1>
      {#if checkSlow}
        <ModeNotice title="Не удалось проверить доступ" text="Нет связи с сервером." action="Повторить" onaction={() => void restore()} />
      {:else}
        <ModeNotice title="Проверяем доступ" busy />
      {/if}
    {:else if !isAdmin || forbidden}
      <h1 id="admin-title" class="sr-only">Панель администратора</h1>
      <ModeNotice title="Доступ только для администраторов" text="У вашей учётной записи нет прав на эту страницу." />
    {:else}
      <div class="intro">
        <div class="min-w-0">
          <h1 id="admin-title" class="text-num font-bold">Панель администратора</h1>
          <p class="mt-1 text-meta text-muted">Тексты, категории, пользователи и подозрительные результаты.</p>
        </div>
        <dl class="counters" aria-label="Сводка">
          {#each counters as c (c.label)}
            <div class="ctr" in:fadeOnly={{ duration: 200 }}>
              <dt class="text-meta text-muted">{c.label}</dt>
              <dd class="tnum font-semibold">{c.value}{#if c.note}<span class="note text-meta text-muted"> · {c.note}</span>{/if}</dd>
            </div>
          {/each}
          {#if stats}
            <div class="ctr flag" class:hot={stats.flaggedResults > 0} in:fadeOnly={{ duration: 200 }}>
              <dt class="text-meta">На проверке</dt>
              <dd class="tnum font-semibold">
                {#if stats.flaggedResults > 0 && tab !== 'review'}
                  <button type="button" class="flag-btn" onclick={() => selectTab('review')} aria-label="На проверке: {stats.flaggedResults}, открыть вкладку «Проверка»"
                    >{stats.flaggedResults}</button
                  >
                {:else}
                  {stats.flaggedResults}
                {/if}
              </dd>
            </div>
          {/if}
        </dl>
      </div>

      <div class="track" role="tablist" aria-label="Разделы админки" tabindex="-1" bind:clientWidth={trackW} onkeydown={onTabKey}>
        <span class="plate" class:ready={plateReady} style:width="{plateW}px" style:transform="translateX({plateX}px)" aria-hidden="true"
        ></span>
        {#each ADMIN_TABS as t (t.id)}
          <button
            bind:this={tabButtons[t.id]}
            id="admin-tab-{t.id}"
            type="button"
            role="tab"
            class="seg text-ui"
            class:active={tab === t.id}
            aria-selected={tab === t.id}
            aria-controls="admin-panel"
            tabindex={tab === t.id ? 0 : -1}
            onclick={() => selectTab(t.id)}>{t.label}</button
          >
        {/each}
      </div>

      <div id="admin-panel" class="tabpanel" role="tabpanel" aria-labelledby="admin-tab-{tab}">
        {#key tab}
          <div in:fadeOnly={{ duration: 180 }}>
            {#if tab === 'review'}
              <AdminModeration
                {guard}
                onchanged={changed}
                reload={resultsChanged}
                onopenuser={(id, username) => (resultsOf = { id, username })}
              />
            {:else if tab === 'users'}
              <AdminUsers {guard} onchanged={changed} onresults={(id, username) => (resultsOf = { id, username })} />
            {:else if tab === 'texts'}
              <AdminTexts {guard} onchanged={changed} />
            {:else}
              <AdminCategories {guard} onchanged={changed} />
            {/if}
          </div>
        {/key}
      </div>
    {/if}
  </section>

  {#if resultsOf && isAdmin && !forbidden}
    <UserResultsDialog
      user={resultsOf}
      {guard}
      onchanged={() => {
        dialogChanged = true
        changed()
      }}
      onclose={() => {
        resultsOf = null
        if (dialogChanged) resultsChanged++
        dialogChanged = false
      }}
    />
  {/if}
</div>

<style>
  .page {
    scrollbar-gutter: stable;
  }
  .wrap {
    padding-left: 32px;
    padding-right: 32px;
  }
  .intro {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px 24px;
    padding-top: clamp(16px, 4vh, 36px);
  }

  /* Сводка: компактная строка чисел; «На проверке» подсвечена тоном акцента, если есть что проверять. */
  .counters {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .ctr {
    display: flex;
    flex-direction: column;
    gap: 1px;
    padding: 6px 12px;
    border-radius: 10px;
    background: var(--color-surface);
  }
  .ctr dd {
    font-size: var(--text-ui);
  }
  .ctr .note {
    font-weight: 400;
  }
  .flag dt {
    color: var(--color-muted);
  }
  .flag.hot {
    background: var(--color-accent-soft);
  }
  .flag.hot dt,
  .flag.hot dd {
    color: var(--color-accent);
  }
  .flag-btn {
    border-radius: 4px;
    text-decoration: underline;
    text-decoration-color: transparent;
    text-underline-offset: 3px;
    transition: transform var(--dur-press) var(--ease-out);
  }
  .flag-btn:hover {
    text-decoration-color: currentColor;
  }
  .flag-btn:active {
    transform: scale(0.95);
  }

  /* Вкладки — сегментированный переключатель с едущей плашкой, как режимы на главной. */
  .track {
    position: relative;
    display: inline-flex;
    max-width: 100%;
    overflow-x: auto;
    scrollbar-width: none;
    align-items: center;
    gap: 2px;
    margin-top: clamp(14px, 2.6vh, 24px);
    padding: 4px;
    border-radius: 12px;
    background: var(--color-sunken);
  }
  .track:focus {
    outline: none;
  }
  .plate {
    position: absolute;
    left: 0;
    top: 4px;
    bottom: 4px;
    border-radius: 9px;
    background: var(--color-surface);
  }
  .plate.ready {
    transition: transform var(--dur) var(--ease-out);
  }
  .seg {
    position: relative;
    z-index: 1;
    flex-shrink: 0;
    padding: 6px 14px;
    border-radius: 9px;
    font-weight: 600;
    /* неактивная вкладка стоит на подложке track (sunken): основной цвет текста, а не muted — контраст ≥ 4.5 во всех темах */
    color: var(--color-ink);
    white-space: nowrap;
    transition: transform var(--dur-press) ease;
  }
  .seg:hover {
    color: var(--color-ink);
  }
  .seg:active {
    transform: scale(0.97);
  }
  .seg.active,
  .seg.active:hover {
    color: var(--color-accent);
  }
  .seg:focus-visible {
    outline-offset: -2px;
  }

  .tabpanel {
    margin-top: 12px;
  }

  @media (max-width: 640px) {
    .wrap {
      padding-left: 16px;
      padding-right: 16px;
    }
    .seg {
      padding: 6px 9px;
      font-size: var(--text-meta);
    }
    .ctr {
      padding: 5px 10px;
    }
  }
</style>
