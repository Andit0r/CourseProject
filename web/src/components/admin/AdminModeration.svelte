<script lang="ts">
  // «Проверка»: подозрительные результаты. Решение по строке — «Убрать из рейтинга» или «Оставить»; строка уходит из списка.
  import { flip } from 'svelte/animate'
  import { adminApi, type Id, type ModerationAction, type SuspiciousResult } from '../../lib/adminApi'
  import { adminErrorText, formatWhen } from '../../lib/admin'
  import { formatPct, formatWpm, resultModeLabel } from '../../lib/stats'
  import { prefersReducedMotion, rise } from '../../lib/motion'
  import ModeNotice from '../ModeNotice.svelte'

  let {
    guard,
    onchanged,
    reload = 0,
    onopenuser,
  }: {
    guard: (e: unknown) => boolean
    onchanged: () => void
    /** Меняется, когда решения приняты в другом месте (окно результатов) — список перезагружается. */
    reload?: number
    onopenuser: (id: Id, username: string) => void
  } = $props()

  let items = $state<SuspiciousResult[]>([])
  let status = $state<'loading' | 'ready' | 'error'>('loading')
  let errorText = $state('')
  let attempt = $state(0)
  let loaded = $state(false)

  $effect(() => {
    void attempt
    void reload
    const ctrl = new AbortController()
    status = 'loading'
    adminApi
      .suspicious(50, ctrl.signal)
      .then((r) => {
        if (ctrl.signal.aborted) return
        items = r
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

  /** Строки, по которым идёт запрос, и ошибки по строкам. */
  let busy = $state<Record<string, ModerationAction | undefined>>({})
  let rowError = $state<Record<string, string | undefined>>({})

  async function decide(r: SuspiciousResult, action: ModerationAction) {
    const key = String(r.id)
    if (busy[key]) return
    busy[key] = action
    rowError[key] = undefined
    try {
      await adminApi.moderate(r.id, action)
      items = items.filter((x) => String(x.id) !== key)
      onchanged()
    } catch (e) {
      if (!guard(e)) rowError[key] = adminErrorText(e)
    } finally {
      busy[key] = undefined
    }
  }

  const flipMs = prefersReducedMotion() ? 0 : 220
</script>

{#if status === 'error' && !loaded}
  <div class="a-panel">
    <ModeNotice title="Не удалось загрузить результаты" text={errorText} action="Повторить" onaction={() => attempt++} />
  </div>
{:else if !loaded}
  <div class="a-panel"><ModeNotice title="Загружаем результаты" busy /></div>
{:else if items.length === 0}
  <div class="a-panel">
    <ModeNotice title="Подозрительных результатов нет" text="Когда темп или ровность покажутся нечеловеческими, результат появится здесь." />
  </div>
{:else}
  <div class="head">
    <p class="text-meta text-muted">
      Скорость или ровность темпа выглядят нечеловеческими. Решение по результату убирает его из списка.
    </p>
    {#if status === 'error'}
      <button type="button" class="a-btn ghost" onclick={() => attempt++}>Не удалось обновить — повторить</button>
    {/if}
  </div>
  <ul class="list" class:stale={status === 'loading'} aria-busy={status === 'loading'}>
    {#each items as r (r.id)}
      {@const key = String(r.id)}
      <li class="row" animate:flip={{ duration: flipMs }} out:rise={{ x: 16, y: 0, duration: 200 }}>
        <div class="who min-w-0">
          <button type="button" class="user text-ui font-semibold" onclick={() => onopenuser(r.userId, r.username)} aria-haspopup="dialog"
            >{r.username}</button
          >
          <p class="text-meta text-muted">{resultModeLabel(r.mode, r.language, r.durationSec)} · {formatWhen(r.createdAt)}</p>
          {#if r.reason}<p class="reason text-meta">{r.reason}</p>{/if}
          {#if r.excludedFromLeaderboard}<span class="a-badge bad mt-1">убран</span>{/if}
        </div>
        <dl class="nums">
          <div>
            <dt class="text-meta text-muted">зн/мин ÷ 5</dt>
            <dd class="big tnum font-bold">{formatWpm(r.wpm)}</dd>
          </div>
          <div>
            <dt class="text-meta text-muted">Точность</dt>
            <dd class="tnum font-semibold">{formatPct(r.accuracy, 0)}</dd>
          </div>
          <div>
            <dt class="text-meta text-muted">Ровность</dt>
            <dd class="tnum font-semibold">{formatPct(r.consistency, 0)}</dd>
          </div>
        </dl>
        <div class="acts">
          <button type="button" class="a-btn primary" class:busy={busy[key] === 'exclude'} disabled={!!busy[key]} onclick={() => decide(r, 'exclude')}
            >{busy[key] === 'exclude' ? 'Убираем…' : 'Убрать из рейтинга'}</button
          >
          <button type="button" class="a-btn" class:busy={busy[key] === 'keep'} disabled={!!busy[key]} onclick={() => decide(r, 'keep')}
            >{busy[key] === 'keep' ? 'Сохраняем…' : 'Оставить'}</button
          >
        </div>
        {#if rowError[key]}
          <p class="a-msg-error err" role="alert" in:rise={{ y: -4, duration: 200 }}>{rowError[key]}</p>
        {/if}
      </li>
    {/each}
  </ul>
{/if}

<style>
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }
  .list {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
    transition: opacity var(--dur) var(--ease-out);
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 8px 24px;
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--color-surface);
  }
  .user {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    border-radius: 4px;
    color: var(--color-ink);
    text-decoration: underline;
    text-decoration-color: transparent;
    text-underline-offset: 3px;
    transition: transform var(--dur-press) var(--ease-out);
  }
  .user:hover {
    color: var(--color-accent);
    text-decoration-color: currentColor;
  }
  .user:active {
    transform: scale(0.98);
  }
  .reason {
    margin-top: 2px;
    color: var(--color-ink);
  }
  .nums {
    display: flex;
    gap: 18px;
  }
  .nums dd {
    font-size: var(--text-ui);
  }
  .nums .big {
    font-size: var(--text-num);
    line-height: 1.2;
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px;
  }
  .err {
    grid-column: 1 / -1;
  }

  @media (max-width: 900px) {
    .row {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .acts {
      grid-column: 1 / -1;
      justify-content: flex-start;
    }
  }
  @media (max-width: 640px) {
    .row {
      grid-template-columns: minmax(0, 1fr);
      padding: 10px 12px;
    }
    .nums {
      gap: 14px;
    }
  }
</style>
