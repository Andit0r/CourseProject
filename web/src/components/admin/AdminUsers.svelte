<script lang="ts">
  // «Пользователи»: поиск, таблица, блокировка и роль (с подтверждением), результаты пользователя.
  import { auth } from '../../lib/auth.svelte'
  import { adminApi, type AdminUser, type Id } from '../../lib/adminApi'
  import { adminErrorText, formatDay, isAdminRole, roleLabel, sameUser } from '../../lib/admin'
  import { formatWpm } from '../../lib/stats'
  import ModeNotice from '../ModeNotice.svelte'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import Pager from './Pager.svelte'
  import RowMenu, { type MenuItem } from './RowMenu.svelte'

  let {
    guard,
    onchanged,
    onresults,
  }: {
    guard: (e: unknown) => boolean
    onchanged: () => void
    onresults: (id: Id, username: string) => void
  } = $props()

  const PAGE_SIZE = 20

  let search = $state('')
  let query = $state('')
  let page = $state(1)
  let attempt = $state(0)

  let items = $state<AdminUser[]>([])
  let total = $state(0)
  let status = $state<'loading' | 'ready' | 'error'>('loading')
  let loaded = $state(false)
  let errorText = $state('')

  // Поиск — с задержкой 300 мс; новый запрос — с первой страницы.
  $effect(() => {
    const v = search.trim()
    const t = setTimeout(() => {
      if (v !== query) {
        query = v
        page = 1
      }
    }, 300)
    return () => clearTimeout(t)
  })

  // Каждый новый запрос отменяет предыдущий — устаревший ответ не перезапишет таблицу.
  $effect(() => {
    const q = query
    const p = page
    void attempt
    const ctrl = new AbortController()
    status = 'loading'
    adminApi
      .users({ q, page: p, pageSize: PAGE_SIZE }, ctrl.signal)
      .then((r) => {
        if (ctrl.signal.aborted) return
        // Страница опустела (например, после изменений) — шаг назад.
        if (r.items.length === 0 && p > 1 && r.total > 0) {
          page = p - 1
          return
        }
        items = r.items
        total = r.total
        loaded = true
        status = 'ready'
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted || guard(e)) return
        errorText = adminErrorText(e)
        status = 'error'
      })
    return () => ctrl.abort()
  })

  // ---- действия ----
  type Pending = { kind: 'block' | 'unblock' | 'admin' | 'user'; user: AdminUser }
  let pending = $state<Pending | null>(null)

  const isMe = (u: AdminUser) => sameUser(u.username, auth.user?.username)

  function menuFor(u: AdminUser): MenuItem[] {
    const me = isMe(u)
    const hint = me ? 'Свою учётную запись менять нельзя' : undefined
    return [
      { label: 'Результаты', onselect: () => onresults(u.id, u.username) },
      u.isBlocked
        ? { label: 'Разблокировать', onselect: () => (pending = { kind: 'unblock', user: u }), disabled: me, hint }
        : { label: 'Заблокировать', onselect: () => (pending = { kind: 'block', user: u }), disabled: me, hint, danger: true },
      isAdminRole(u.role)
        ? { label: 'Снять права админа', onselect: () => (pending = { kind: 'user', user: u }), disabled: me, hint, danger: true }
        : { label: 'Сделать админом', onselect: () => (pending = { kind: 'admin', user: u }), disabled: me, hint },
    ]
  }

  const confirmText = $derived.by(() => {
    if (!pending) return null
    const name = pending.user.username
    switch (pending.kind) {
      case 'block':
        return {
          title: `Заблокировать ${name}?`,
          text: 'Пользователь не сможет входить на сайт, пока его не разблокируют.',
          label: 'Заблокировать',
          danger: true,
        }
      case 'unblock':
        return { title: `Разблокировать ${name}?`, text: 'Пользователь снова сможет входить на сайт.', label: 'Разблокировать', danger: false }
      case 'admin':
        return { title: `Сделать ${name} администратором?`, text: 'Он получит доступ к этой панели.', label: 'Сделать админом', danger: false }
      case 'user':
        return { title: `Снять права администратора у ${name}?`, text: 'Он потеряет доступ к этой панели.', label: 'Снять права', danger: true }
    }
  })

  async function runPending() {
    const p = pending
    if (!p) return
    try {
      const id = String(p.user.id)
      if (p.kind === 'block' || p.kind === 'unblock') {
        const r = await adminApi.setBlocked(p.user.id, p.kind === 'block')
        const row = items.find((x) => String(x.id) === id)
        if (row) row.isBlocked = typeof r?.isBlocked === 'boolean' ? r.isBlocked : p.kind === 'block'
      } else {
        const r = await adminApi.setRole(p.user.id, p.kind === 'admin' ? 'Admin' : 'User')
        const row = items.find((x) => String(x.id) === id)
        if (row) row.role = r?.role ?? (p.kind === 'admin' ? 'Admin' : 'User')
      }
      onchanged()
    } catch (e) {
      if (guard(e)) return
      throw e
    }
  }
</script>

<div class="bar">
  <label class="search">
    <span class="sr-only">Поиск по нику или email</span>
    <input class="a-field" type="search" placeholder="Найти по нику или email" autocomplete="off" spellcheck="false" bind:value={search} />
  </label>
</div>

<div class="a-panel" aria-busy={status === 'loading'}>
  {#if status === 'error' && !loaded}
    <ModeNotice title="Не удалось загрузить пользователей" text={errorText} action="Повторить" onaction={() => attempt++} />
  {:else if !loaded}
    <ModeNotice title="Загружаем пользователей" busy />
  {:else if items.length === 0}
    <div class:stale={status === 'loading'}>
      <ModeNotice title={query ? 'Никого не нашли' : 'Пользователей пока нет'} text={query ? `По запросу «${query}» совпадений нет.` : undefined} />
    </div>
  {:else}
    {#if status === 'error'}
      <p class="a-msg-error m-1.5" role="alert">
        {errorText} <button type="button" class="a-btn link" onclick={() => attempt++}>Повторить</button>
      </p>
    {/if}
    <table class="a-table" class:stale={status === 'loading'}>
      <caption class="sr-only">Пользователи</caption>
      <thead>
        <tr>
          <th scope="col">Ник</th>
          <th scope="col" class="hide-md">Email</th>
          <th scope="col" class="w-role hide-sm">Роль</th>
          <th scope="col" class="num w-n hide-sm">Результатов</th>
          <th scope="col" class="num w-n hide-sm">Лучший</th>
          <th scope="col" class="w-date hide-md">Регистрация</th>
          <th scope="col" class="w-status hide-sm">Статус</th>
          <th scope="col" class="act w-act"><span class="sr-only">Действия</span></th>
        </tr>
      </thead>
      <tbody>
        {#each items as u (u.id)}
          <tr class:blocked={u.isBlocked}>
            <td>
              <span class="ell font-semibold">{u.username}{#if isMe(u)}<span class="you">вы</span>{/if}</span>
              <span class="ell sub only-sm text-muted">
                {roleLabel(u.role)}{#if u.isBlocked} · <span class="text-error">заблокирован</span>{/if}
              </span>
            </td>
            <td class="hide-md text-muted" title={u.email}>{u.email}</td>
            <td class="hide-sm">
              {#if isAdminRole(u.role)}<span class="a-badge on">Админ</span>{:else}<span class="text-muted">{roleLabel(u.role)}</span>{/if}
            </td>
            <td class="num hide-sm">{u.resultsCount ?? 0}</td>
            <td class="num hide-sm font-semibold">{u.bestWpm == null ? '—' : formatWpm(u.bestWpm)}</td>
            <td class="hide-md text-muted">{formatDay(u.createdAt)}</td>
            <td class="hide-sm">
              {#if u.isBlocked}<span class="a-badge bad">заблокирован</span>{:else}<span class="text-muted">активен</span>{/if}
            </td>
            <td class="act">
              <RowMenu subject={u.username} items={menuFor(u)} />
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    <Pager {page} {total} pageSize={PAGE_SIZE} label="Всего: {total}" onpage={(p) => (page = p)} />
  {/if}
</div>

{#if pending && confirmText}
  <ConfirmDialog
    title={confirmText.title}
    text={confirmText.text}
    confirmLabel={confirmText.label}
    danger={confirmText.danger}
    onconfirm={runPending}
    onclose={() => (pending = null)}
  />
{/if}

<style>
  .bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 8px;
  }
  .search {
    flex: 1 1 260px;
    max-width: 360px;
  }
  .w-role {
    width: 96px;
  }
  .w-n {
    width: 108px;
  }
  .w-date {
    width: 112px;
  }
  .w-status {
    width: 124px;
  }
  .w-act {
    width: 128px;
  }
  .you {
    margin-left: 6px;
    font-weight: 600;
    color: var(--color-accent);
  }
  .sub {
    margin-top: 1px;
    font-weight: 400;
  }
  tr.blocked td:first-child .ell:first-child {
    color: var(--color-muted);
  }
  @media (max-width: 640px) {
    .search {
      max-width: none;
    }
    .w-act {
      width: 48px;
    }
  }
</style>
