<script lang="ts">
  import { pluralRu } from '../lib/metrics'
  import type { SaveState } from '../lib/results'
  import { formatFlow, formatTime, type SurvivalSummary } from '../lib/survival'
  import SaveStatus from './SaveStatus.svelte'

  let {
    summary,
    best,
    isNew,
    modeLabel,
    onrestart,
    save = 'none',
    onretry,
    onlogin,
  }: {
    summary: SurvivalSummary
    /** Личный рекорд (с учётом этой игры). */
    best: number
    isNew: boolean
    modeLabel: string
    onrestart: () => void
    save?: SaveState
    onretry?: () => void
    onlogin?: () => void
  } = $props()

  const rows = $derived([
    { k: 'Время выживания', v: formatTime(summary.durationMs) },
    { k: 'Знаков в минуту', v: String(Math.round(summary.cpm)) },
    { k: 'Точность', v: `${Math.round(summary.accuracy)}%` },
    { k: 'Ошибки', v: String(summary.errors) },
    { k: 'Скорость потока', v: formatFlow(summary.flow) },
  ])
</script>

<section class="result" aria-labelledby="surv-title">
  <div class="blk head" style:--i="0">
    <div class="flex items-baseline gap-4">
      <h2 id="surv-title" class="text-num font-bold">Игра окончена</h2>
      <p class="text-meta text-muted">{modeLabel}</p>
    </div>
  </div>

  <div class="blk main" style:--i="1">
    <div class="tnum text-hero font-bold text-accent">{summary.saved}</div>
    <p class="mt-1 text-meta text-muted">{pluralRu(summary.saved, ['слово спасено', 'слова спасено', 'слов спасено'])}</p>
    <p class="best mt-2 text-ui font-semibold">
      {#if isNew}
        <span class="badge">Новый рекорд</span>
      {/if}
      Рекорд: <span class="tnum">{best}</span>
      {pluralRu(best, ['слово', 'слова', 'слов'])}
    </p>
    <dl class="tiles">
      {#each rows as r (r.k)}
        <div class="tile">
          <dt class="text-meta text-muted">{r.k}</dt>
          <dd class="tnum text-meta font-semibold">{r.v}</dd>
        </div>
      {/each}
    </dl>
  </div>

  <div class="blk actions flex flex-wrap items-center gap-3" style:--i="2">
    <button type="button" class="btn primary text-ui font-semibold" onclick={onrestart}>Играть снова</button>
    <span class="ml-2 text-meta text-muted">Tab — играть снова</span>
    <div class="ml-auto"><SaveStatus {save} {onretry} {onlogin} /></div>
  </div>
</section>

<style>
  /*
   * Те же правила, что у итога забега: начинается от общего верхнего края, тянется по высоте
   * до --fill-h (низ клавиатуры экрана печати); свободную высоту забирают плитки, кнопки — внизу.
   */
  .result {
    --text-hero: clamp(2.75rem, 9vh, 6rem);
    display: flex;
    flex-direction: column;
    flex: none;
    min-height: min(100%, var(--fill-h, 0px));
  }
  .head {
    margin-bottom: clamp(10px, 2.5vh, 32px);
  }
  .main {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
  }
  .tiles {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    gap: clamp(4px, 0.6vh, 8px);
    max-width: 420px;
    margin-top: clamp(10px, 2.5vh, 32px);
  }
  .tile {
    flex: 1 1 0;
    min-height: 30px;
    max-height: 60px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 12px;
    border-radius: 6px;
    background: var(--color-surface);
  }
  .actions {
    margin-top: clamp(14px, 3vh, 40px);
  }
  .blk {
    animation: enter var(--dur-slow) var(--ease-out) both;
    animation-delay: calc(var(--i, 0) * 50ms);
  }
  @keyframes enter {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
  .badge {
    margin-right: 8px;
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--color-accent-soft);
    color: var(--color-accent);
  }
  .btn {
    padding: 10px 18px;
    border-radius: 10px;
    transition:
      transform 100ms ease,
      opacity 120ms ease;
  }
  .btn:active {
    transform: scale(0.97);
  }
  .primary {
    background: var(--color-accent);
    color: var(--color-on-accent, #fff);
  }
  .primary:hover {
    background: var(--color-accent-hover);
  }
</style>
