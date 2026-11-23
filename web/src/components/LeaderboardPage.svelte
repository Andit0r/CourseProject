<script lang="ts">
  import { auth, logout } from '../lib/auth.svelte'
  import {
    api,
    ApiError,
    type LeaderboardEntry,
    type LeaderboardMetric,
    type LeaderboardPeriod,
    type LeaderboardResponse,
  } from '../lib/api'
  import { fadeOnly, rise } from '../lib/motion'
  import { radioKeydown } from '../lib/themeRadio'
  import { formatPct, formatWpm, isMe, leaderboardModeLabel, meOutside } from '../lib/stats'
  import ModeNotice from './ModeNotice.svelte'

  const PERIODS: { id: LeaderboardPeriod; label: string }[] = [
    { id: 'day', label: 'Сегодня' },
    { id: 'week', label: 'Неделя' },
    { id: 'all', label: 'Всё время' },
  ]
  const METRICS: { id: LeaderboardMetric; label: string }[] = [
    { id: 'speed', label: 'Скорость' },
    { id: 'accuracy', label: 'Точность' },
  ]

  // Фильтры живут только в состоянии страницы.
  let period = $state<LeaderboardPeriod>('week')
  let metric = $state<LeaderboardMetric>('speed')

  let data = $state<LeaderboardResponse | null>(null)
  let status = $state<'loading' | 'ready' | 'error'>('loading')
  let errorText = $state('')
  let attempt = $state(0)

  // Каждый новый запрос отменяет предыдущий: устаревший ответ не перезапишет таблицу.
  $effect(() => {
    const p = period
    const m = metric
    const token = auth.token
    void attempt
    const ctrl = new AbortController()
    status = 'loading'
    api
      .getLeaderboard(p, m, 50, ctrl.signal)
      .then((r) => {
        if (ctrl.signal.aborted) return
        data = {
          entries: Array.isArray(r?.entries) ? r.entries : [],
          me: r?.me ?? null,
        }
        status = 'ready'
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return
        // Недействительный токен: выходим, запрос повторится уже гостем.
        if (token && e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          logout()
          return
        }
        errorText = e instanceof Error ? e.message : 'Что-то пошло не так.'
        status = 'error'
      })
    return () => ctrl.abort()
  })

  const entries = $derived(data?.entries ?? [])
  const me = $derived(data?.me ?? null)
  const showMine = $derived(meOutside(entries, me))
  /** Повторная загрузка поверх уже показанной таблицы — таблица остаётся, но приглушается. */
  const refreshing = $derived(status === 'loading' && data !== null)
</script>

{#snippet row(e: LeaderboardEntry, mine: boolean)}
  <tr class:me={mine}>
    <td class="c-rank tnum">{e.rank}</td>
    <td class="c-name">
      <span class="name">{e.username}</span>{#if mine}<span class="you">вы</span>{/if}
    </td>
    <td class="c-num tnum" class:cur={metric === 'speed'}>{formatWpm(e.wpm)}</td>
    <td class="c-num tnum" class:cur={metric === 'accuracy'}>{formatPct(e.accuracy)}</td>
    <td class="c-mode">{leaderboardModeLabel(e.mode, e.durationSec)}</td>
  </tr>
{/snippet}

<div class="page h-full overflow-y-auto">
  <section class="wrap mx-auto w-full max-w-[1080px] pb-10" aria-labelledby="board-title">
    <div class="intro">
      <h1 id="board-title" class="text-num font-bold">Рейтинг</h1>

      <div class="filters">
        <div
          class="flex items-center gap-1"
          role="radiogroup"
          aria-label="Период"
          tabindex="-1"
          onkeydown={(e) =>
            radioKeydown(
              e,
              PERIODS.map((p) => p.id),
              period,
              (id) => (period = id),
            )}
        >
          {#each PERIODS as p (p.id)}
            <button
              type="button"
              role="radio"
              aria-checked={period === p.id}
              tabindex={period === p.id ? 0 : -1}
              class="chip text-meta"
              onclick={() => (period = p.id)}>{p.label}</button
            >
          {/each}
        </div>
        <span class="sep" aria-hidden="true"></span>
        <div
          class="flex items-center gap-1"
          role="radiogroup"
          aria-label="Метрика"
          tabindex="-1"
          onkeydown={(e) =>
            radioKeydown(
              e,
              METRICS.map((m) => m.id),
              metric,
              (id) => (metric = id),
            )}
        >
          {#each METRICS as m (m.id)}
            <button
              type="button"
              role="radio"
              aria-checked={metric === m.id}
              tabindex={metric === m.id ? 0 : -1}
              class="chip text-meta"
              onclick={() => (metric = m.id)}>{m.label}</button
            >
          {/each}
        </div>
      </div>
    </div>

    <div class="panel" aria-busy={status === 'loading'}>
      {#if status === 'error'}
        <ModeNotice title="Не удалось загрузить рейтинг" text={errorText} action="Повторить" onaction={() => attempt++} />
      {:else if data === null}
        <ModeNotice title="Загружаем рейтинг" busy />
      {:else if entries.length === 0 && !me}
        {#key `${period}:${metric}`}
          <div class="empty" class:stale={refreshing}>
            <ModeNotice title="Пока никого нет, станьте первым" text="Пройдите тренировку — результат появится здесь." />
          </div>
        {/key}
      {:else}
        <table class="board" class:stale={refreshing}>
          <caption class="sr-only">
            Рейтинг: {PERIODS.find((p) => p.id === period)?.label}, по метрике «{METRICS.find((m) => m.id === metric)?.label}»
          </caption>
          <colgroup>
            <col class="w-rank" />
            <col />
            <col class="w-num" />
            <col class="w-num" />
            <col class="w-mode" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" class="c-rank">№</th>
              <th scope="col" class="c-name">Игрок</th>
              <th scope="col" class="c-num" class:cur={metric === 'speed'} aria-sort={metric === 'speed' ? 'descending' : undefined}
                >зн/мин ÷ 5</th
              >
              <th scope="col" class="c-num" class:cur={metric === 'accuracy'} aria-sort={metric === 'accuracy' ? 'descending' : undefined}
                >Точность</th
              >
              <th scope="col" class="c-mode">Режим</th>
            </tr>
          </thead>
          {#key `${period}:${metric}`}
            <tbody in:fadeOnly={{ duration: 200 }}>
              {#each entries as e, i (i)}
                {@render row(e, isMe(e, me))}
              {/each}
              {#if entries.length === 0}
                <tr>
                  <td colspan="5" class="none text-muted">Пока никого нет, станьте первым</td>
                </tr>
              {/if}
            </tbody>
          {/key}
          {#if showMine && me}
            <tbody class="mine" in:rise={{ y: 4, duration: 220 }}>
              <tr class="gap">
                <th scope="rowgroup" colspan="5" class="text-meta font-medium">Ваше место</th>
              </tr>
              {@render row(me, true)}
            </tbody>
          {/if}
        </table>
      {/if}
    </div>

    <p class="note text-meta text-muted">Результаты с подозрительным темпом проверяет модератор и может убрать из рейтинга.</p>
  </section>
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
    align-items: center;
    justify-content: space-between;
    gap: 12px 24px;
    padding-top: clamp(16px, 4.5vh, 44px);
  }
  .filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }
  .filters [role='radiogroup']:focus {
    outline: none;
  }

  /* Чипы — как параметры режима на главной. */
  .chip {
    min-width: 32px;
    padding: 4px 10px;
    border-radius: 7px;
    font-weight: 600;
    color: var(--color-muted);
    transition: transform var(--dur-press) var(--ease-out);
  }
  .chip:hover {
    color: var(--color-ink);
    background: var(--color-sunken);
  }
  .chip:active {
    transform: scale(0.95);
  }
  .chip[aria-checked='true'],
  .chip[aria-checked='true']:hover {
    color: var(--color-accent);
    background: var(--color-accent-soft);
  }
  .sep {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: var(--color-faint);
  }

  .panel {
    margin-top: clamp(14px, 3vh, 28px);
    padding: 8px 12px 12px;
    border-radius: 16px;
    background: var(--color-surface);
  }
  .panel :global(.notice) {
    padding-left: 12px;
    padding-right: 12px;
  }
  .empty,
  .board {
    transition: opacity var(--dur) var(--ease-out);
  }
  .stale {
    opacity: 0.5;
  }

  .board {
    width: 100%;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 0;
    font-size: var(--text-ui);
  }
  .w-rank {
    width: 56px;
  }
  .w-num {
    width: 112px;
  }
  .w-mode {
    width: 128px;
  }
  th,
  td {
    padding: 10px 12px;
    text-align: left;
    white-space: nowrap;
  }
  thead th {
    padding-top: 10px;
    padding-bottom: 8px;
    font-size: var(--text-meta);
    font-weight: 500;
    color: var(--color-muted);
  }
  thead th.cur {
    color: var(--color-ink);
    font-weight: 600;
  }
  .c-num {
    text-align: right;
  }
  .c-mode {
    text-align: right;
    color: var(--color-muted);
  }
  thead .c-mode {
    color: var(--color-muted);
  }
  .c-rank {
    color: var(--color-muted);
  }
  tbody .c-num {
    color: var(--color-muted);
  }
  tbody .c-num.cur {
    color: var(--color-ink);
    font-weight: 600;
  }
  .c-name {
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 500;
  }
  .name {
    display: block;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .you {
    margin-left: 8px;
    font-size: var(--text-meta);
    font-weight: 600;
    color: var(--color-accent);
  }

  /* Ваша строка — подсветка тоном акцента, скруглённые края. */
  tr.me td {
    background: var(--color-accent-soft);
  }
  tr.me td:first-child {
    border-radius: 10px 0 0 10px;
    color: var(--color-ink);
    font-weight: 600;
  }
  tr.me td:last-child {
    border-radius: 0 10px 10px 0;
  }

  /* «Ваше место»: отделено отступом и подписью, без линий. */
  .mine .gap th {
    padding-top: 18px;
    padding-bottom: 6px;
    color: var(--color-muted);
  }
  .none {
    padding: 24px 12px;
  }

  .note {
    margin-top: 12px;
    padding: 0 12px;
  }

  @media (max-width: 640px) {
    .wrap {
      padding-left: 16px;
      padding-right: 16px;
    }
    .panel {
      padding: 4px 4px 8px;
    }
    .w-rank {
      width: 40px;
    }
    .w-num {
      width: 84px;
    }
    .w-mode,
    .c-mode {
      display: none;
    }
    th,
    td {
      padding-left: 8px;
      padding-right: 8px;
    }
    thead th {
      white-space: normal;
    }
    .note {
      padding: 0 4px;
    }
  }
</style>
