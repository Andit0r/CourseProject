<script lang="ts">
  import { auth, logout, openAuth } from '../lib/auth.svelte'
  import { api, ApiError, type ResultItem, type StatsResponse } from '../lib/api'
  import type { WeakKey } from '../lib/weakWords'
  import type { Page } from '../lib/route'
  import { rise } from '../lib/motion'
  import { fillDays, formatBestSurvival, formatPct, formatPractice, formatWpm, memberSince, relativeDay, resultModeLabel } from '../lib/stats'
  import ModeNotice from './ModeNotice.svelte'
  import PasswordDialog from './PasswordDialog.svelte'
  import ProgressChart from './ProgressChart.svelte'

  let { onnavigate }: { onnavigate: (p: Page) => void } = $props()

  const FIRST = 10
  const MAX = 50

  let status = $state<'loading' | 'ready' | 'error'>('loading')
  let errorText = $state('')
  let stats = $state<StatsResponse | null>(null)
  let results = $state<ResultItem[]>([])
  let weak = $state<WeakKey[] | null>(null)
  let weakFailed = $state(false)
  let more = $state<'idle' | 'loading' | 'error'>('idle')
  let attempt = $state(0)
  let pwOpen = $state(false)
  /** Номер загрузки: «Показать ещё» от прошлого пользователя не попадёт в таблицу. */
  let gen = 0

  function authFailed(e: unknown): boolean {
    return e instanceof ApiError && (e.status === 401 || e.status === 403)
  }

  // Загружаем по токену (а не по auth.user): пока сессия восстанавливается, данные уже идут;
  // вход/выход перезапускает загрузку, старые ответы отменяются.
  $effect(() => {
    const token = auth.token
    void attempt
    const id = ++gen
    stats = null
    results = []
    weak = null
    weakFailed = false
    more = 'idle'
    if (!token) return

    const ctrl = new AbortController()
    const signal = ctrl.signal
    status = 'loading'

    Promise.all([api.getStats(new Date().getTimezoneOffset(), signal), api.getResults(FIRST, signal)])
      .then(([s, r]) => {
        if (signal.aborted || id !== gen) return
        stats = s
        results = Array.isArray(r) ? r : []
        status = 'ready'
      })
      .catch((e: unknown) => {
        if (signal.aborted || id !== gen) return
        if (authFailed(e)) return logout()
        errorText = e instanceof Error ? e.message : 'Что-то пошло не так.'
        status = 'error'
      })

    api
      .getWeakKeys(5)
      .then((w) => {
        if (signal.aborted || id !== gen) return
        weak = Array.isArray(w) ? w : []
      })
      .catch(() => {
        if (signal.aborted || id !== gen) return
        weakFailed = true
      })

    return () => ctrl.abort()
  })

  async function showMore() {
    const id = gen
    more = 'loading'
    try {
      const r = await api.getResults(MAX)
      if (id !== gen) return
      results = Array.isArray(r) ? r : results
      more = 'idle'
    } catch (e) {
      if (id !== gen) return
      if (authFailed(e)) return logout()
      more = 'error'
    }
  }

  const days = $derived(stats ? fillDays(stats.daily ?? []) : [])
  const hasRecent = $derived(days.some((d) => !d.empty))
  const canMore = $derived(!!stats && results.length < MAX && stats.total > results.length && results.length >= FIRST)
  const weakMax = $derived(weak && weak.length ? Math.max(...weak.map((w) => w.missRate), 0.0001) : 1)

  const tiles = $derived(
    stats
      ? [
          { label: 'Средняя скорость', value: formatWpm(stats.avgWpm), note: 'зн/мин ÷ 5 · 30 дней', accent: false },
          { label: 'Лучший результат', value: formatWpm(stats.bestWpm), note: 'зн/мин ÷ 5', accent: true },
          { label: 'Точность', value: formatPct(stats.avgAccuracy), note: 'за 30 дней', accent: false },
          { label: 'Время за практикой', value: formatPractice(stats.practiceSeconds), note: 'всего', accent: false },
          { label: 'Рекорд в выживании', value: formatBestSurvival(stats.bestSurvival), note: 'за один забег', accent: false },
        ]
      : [],
  )

  const keyLabel = (k: string) => (k === ' ' ? '␣' : k.toUpperCase())
</script>

<div class="page h-full overflow-y-auto">
  <section class="wrap mx-auto w-full max-w-[1080px] pb-10" aria-labelledby="cabinet-title">
    {#if !auth.token}
      <h1 id="cabinet-title" class="sr-only">Личный кабинет</h1>
      <div class="intro">
        <ModeNotice
          title="Войдите, чтобы видеть статистику"
          text="Здесь появятся ваш прогресс по дням, слабые буквы и история тренировок."
          action="Войти"
          haspopup
          onaction={() => openAuth('login')}
        />
      </div>
    {:else if status === 'loading' || !stats}
      <h1 id="cabinet-title" class="sr-only">Личный кабинет</h1>
      <div class="intro">
        {#if status === 'error'}
          <ModeNotice title="Не удалось загрузить статистику" text={errorText} action="Повторить" onaction={() => attempt++} />
        {:else}
          <ModeNotice title="Загружаем статистику" busy />
        {/if}
      </div>
    {:else if stats.total === 0}
      <h1 id="cabinet-title" class="sr-only">Личный кабинет</h1>
      <div class="intro">
        <ModeNotice
          title="Вы ещё не проходили тренировки"
          text="Пройдите первую — здесь появятся скорость, точность и прогресс по дням."
          action="Начать"
          onaction={() => onnavigate('train')}
        />
      </div>
    {:else}
      <div class="intro blk" style:--i="0">
        <h1 id="cabinet-title" class="text-num font-bold">{auth.user?.username ?? 'Личный кабинет'}</h1>
        <p class="mt-1.5 text-meta text-muted">
          {memberSince(stats.firstResultAt, stats.total)} ·
          <button type="button" class="plink text-meta font-medium" aria-haspopup="dialog" onclick={() => (pwOpen = true)}>Сменить пароль</button>
        </p>
      </div>

      <dl class="tiles">
        {#each tiles as t, i (t.label)}
          <div class="tile blk" style:--i={i + 1}>
            <dt class="text-meta text-muted">{t.label}</dt>
            <dd class="val tnum font-bold" class:text-accent={t.accent}>{t.value}</dd>
            <dd class="text-meta text-muted">{t.note}</dd>
          </div>
        {/each}
      </dl>

      <div class="cols">
        <section class="panel blk" style:--i="5" aria-labelledby="progress-title">
          <div class="head">
            <h2 id="progress-title" class="text-ui font-semibold">Прогресс за 14 дней</h2>
            <p class="text-meta text-muted">средняя скорость за день, зн/мин ÷ 5</p>
          </div>
          <ProgressChart slots={days} />
          {#if !hasRecent}
            <p class="mt-2 text-meta text-muted">За последние 14 дней тренировок не было.</p>
          {/if}
        </section>

        <section class="panel blk" style:--i="6" aria-labelledby="weak-title">
          <h2 id="weak-title" class="text-ui font-semibold">Слабые буквы</h2>
          <p class="mt-1 text-meta text-muted">Доля ошибок на клавише по всем тренировкам</p>
          {#if weakFailed}
            <p class="mt-5 text-meta text-muted">Не удалось загрузить слабые буквы.</p>
          {:else if weak === null}
            <span class="dots mt-5" role="status" aria-label="Загружаем слабые буквы"><span></span><span></span><span></span></span>
          {:else if weak.length === 0}
            <p class="mt-5 text-ui text-muted">Пока мало данных</p>
          {:else}
            <ul class="weak">
              {#each weak as w, i (w.key)}
                <li class="wk" style:--i={i}>
                  <span class="k text-ui font-semibold">{keyLabel(w.key)}</span>
                  <span class="track" aria-hidden="true">
                    <span class="fill" style:--w={Math.max(0.02, w.missRate / weakMax)}></span>
                  </span>
                  <span class="pct tnum text-meta">{formatPct(w.missRate * 100)}</span>
                </li>
              {/each}
            </ul>
          {/if}
        </section>
      </div>

      <section class="recent blk" style:--i="7" aria-labelledby="recent-title">
        <h2 id="recent-title" class="text-ui font-semibold">Последние тренировки</h2>
        <div class="panel table-panel">
          <table class="runs">
            <thead>
              <tr>
                <th scope="col" class="c-date">Дата</th>
                <th scope="col">Режим</th>
                <th scope="col" class="c-num">зн/мин ÷ 5</th>
                <th scope="col" class="c-num">Точность</th>
              </tr>
            </thead>
            <tbody>
              {#each results as r, i (r.id ?? i)}
                <tr in:rise={{ y: 4, duration: 200 }}>
                  <td class="c-date text-muted">{relativeDay(r.createdAt)}</td>
                  <td class="c-mode">{resultModeLabel(r.mode, r.language, r.durationSec)}</td>
                  <td class="c-num tnum font-semibold">{formatWpm(r.wpm)}</td>
                  <td class="c-num tnum">{formatPct(r.accuracy, 0)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
          {#if canMore || more === 'error'}
            <div class="more">
              <button type="button" class="btn text-meta font-semibold" disabled={more === 'loading'} onclick={showMore}>
                {more === 'loading' ? 'Загружаем…' : 'Показать ещё'}
              </button>
              {#if more === 'error'}
                <span class="text-meta text-error" role="status">Не удалось загрузить, попробуйте ещё раз.</span>
              {/if}
            </div>
          {/if}
        </div>
      </section>
    {/if}
  </section>
</div>

{#if pwOpen && auth.token}
  <PasswordDialog onclose={() => (pwOpen = false)} />
{/if}

<style>
  .page {
    scrollbar-gutter: stable;
  }
  .wrap {
    padding-left: 32px;
    padding-right: 32px;
  }
  .intro {
    padding-top: clamp(16px, 4.5vh, 44px);
  }

  /* Блоки появляются по очереди, как итог забега. */
  .blk {
    animation: enter var(--dur-slow) var(--ease-out) both;
    animation-delay: calc(var(--i, 0) * 40ms);
  }
  @keyframes enter {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 10px;
    margin-top: clamp(14px, 3vh, 28px);
  }
  .tile {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    padding: 14px 14px;
    border-radius: 14px;
    background: var(--color-surface);
  }
  .val {
    font-size: clamp(1.5rem, 4.2vh, 2rem);
    line-height: 1.15;
    letter-spacing: -0.01em;
    white-space: nowrap;
  }

  .cols {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    margin-top: 10px;
  }
  @media (min-width: 960px) {
    .cols {
      grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr);
    }
  }
  .panel {
    min-width: 0;
    padding: 16px 20px 18px;
    border-radius: 16px;
    background: var(--color-surface);
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 16px;
  }

  /* Слабые буквы: полосы по доле ошибок. */
  .weak {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 18px;
  }
  .wk {
    display: grid;
    grid-template-columns: 24px minmax(0, 1fr) 52px;
    align-items: center;
    gap: 12px;
  }
  .k {
    text-align: center;
  }
  .track {
    height: 8px;
    border-radius: 999px;
    background: var(--color-sunken);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: var(--color-accent);
    transform: scaleX(var(--w, 0));
    transform-origin: left center;
    animation: bar var(--dur-slow) var(--ease-out) both;
    animation-delay: calc(200ms + var(--i, 0) * 40ms);
  }
  @keyframes bar {
    from {
      transform: scaleX(0);
    }
  }
  .pct {
    text-align: right;
    color: var(--color-muted);
  }

  .recent {
    margin-top: clamp(20px, 4vh, 36px);
  }
  .table-panel {
    margin-top: 10px;
    padding: 6px 8px 8px;
  }
  .runs {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
  }
  .runs th,
  .runs td {
    padding: 9px 12px;
    text-align: left;
  }
  .runs thead th {
    font-size: var(--text-meta);
    font-weight: 500;
    color: var(--color-muted);
    white-space: nowrap;
  }
  .runs tbody tr:hover td {
    background: var(--color-bg);
  }
  .runs tbody td:first-child {
    border-radius: 8px 0 0 8px;
  }
  .runs tbody td:last-child {
    border-radius: 0 8px 8px 0;
  }
  .c-date {
    width: 112px;
    white-space: nowrap;
  }
  .c-num {
    width: 104px;
    text-align: right !important;
    white-space: nowrap;
  }

  .more {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    padding: 10px 12px 4px;
  }
  .btn {
    padding: 8px 14px;
    border-radius: 9px;
    background: var(--color-sunken);
    color: var(--color-ink);
    transition:
      transform var(--dur-press) var(--ease-out),
      opacity 120ms ease;
  }
  .btn:hover {
    opacity: 0.8;
  }
  .btn:active {
    transform: scale(0.97);
  }
  .btn:disabled {
    opacity: 0.6;
    cursor: progress;
  }

  .dots {
    display: inline-flex;
    gap: 6px;
    height: 20px;
    align-items: center;
  }
  .dots span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--color-faint);
    animation: pulse 900ms var(--ease-out) infinite;
  }
  .dots span:nth-child(2) {
    animation-delay: 150ms;
  }
  .dots span:nth-child(3) {
    animation-delay: 300ms;
  }
  @keyframes pulse {
    50% {
      opacity: 0.25;
      transform: translateY(-3px);
    }
  }

  /* 5 плиток: в ряд только на широком экране, иначе 2+2+1 с растяжением последней. */
  @media (max-width: 1099px) {
    .tiles {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .tile:last-child:nth-child(odd) {
      grid-column: 1 / -1;
    }
  }
  .plink {
    color: var(--color-accent);
    border-radius: 4px;
    text-decoration: underline;
    text-decoration-color: transparent;
    text-underline-offset: 3px;
    transition: transform var(--dur-press) var(--ease-out);
  }
  .plink:hover {
    color: var(--color-accent-hover);
    text-decoration-color: currentColor;
  }
  .plink:active {
    transform: scale(0.98);
  }
  @media (max-width: 640px) {
    .wrap {
      padding-left: 16px;
      padding-right: 16px;
    }
    .panel {
      padding: 14px 14px 16px;
    }
    .tile {
      padding: 12px 14px;
    }
    .val {
      font-size: 1.375rem;
    }
    .table-panel {
      padding: 4px 2px 6px;
    }
    .runs th,
    .runs td {
      padding-left: 8px;
      padding-right: 8px;
    }
    .c-date {
      width: 72px;
    }
    .c-num {
      width: 64px;
    }
    .runs {
      table-layout: fixed;
    }
    .runs thead th {
      white-space: normal;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .blk,
    .fill,
    .dots span {
      animation: none;
    }
  }
</style>
