<script lang="ts">
  import { pluralRu, type Keystroke, type RunSummary } from '../lib/metrics'
  import type { LayoutId } from '../lib/layouts'
  import ErrorHeatmap from './ErrorHeatmap.svelte'
  import type { SaveState } from '../lib/results'
  import { easeOut, prefersReducedMotion } from '../lib/motion'
  import SaveStatus from './SaveStatus.svelte'

  let {
    summary,
    modeLabel,
    onrestart,
    save = 'none',
    onretry,
    onlogin,
    title = 'Результат забега',
    source = null,
    keys = [],
    layout = 'en',
  }: {
    /** Нажатия забега — для тепловой карты ошибок. */
    keys?: Keystroke[]
    /** Раскладка клавиатуры забега. */
    layout?: LayoutId
    summary: RunSummary
    modeLabel: string
    /** Заголовок итога («Цитата набрана», «Код набран»…). */
    title?: string
    /** Источник цитаты/сниппета — показывается под заголовком. */
    source?: string | null
    onrestart: (newText: boolean) => void
    save?: SaveState
    onretry?: () => void
    onlogin?: () => void
  } = $props()

  // ---- график темпа ----
  // Система координат графика = реальные пиксели его области: график тянется по ширине и высоте
  // свободного места, а подписи осей не масштабируются вместе с ним.
  let boxW = $state(0)
  let boxH = $state(0)
  const W = $derived(Math.max(240, boxW || 640))
  const H = $derived(Math.max(120, boxH || 250))
  const PAD = { l: 40, r: 12, t: 18, b: 28 }
  const series = $derived(summary.series)

  const yMax = $derived.by(() => {
    const m = Math.max(10, ...series.map((s) => s.wpm))
    const step = m > 100 ? 25 : m > 40 ? 20 : 10
    return Math.ceil((m * 1.1) / step) * step
  })
  const yTicks = $derived([0, yMax / 2, yMax])
  const n = $derived(series.length)

  function x(sec: number): number {
    // секунды от 1 до n → по всей ширине; одиночная точка — по центру
    if (n <= 1) return (PAD.l + W - PAD.r) / 2
    return PAD.l + ((sec - 1) / (n - 1)) * (W - PAD.l - PAD.r)
  }
  function y(v: number): number {
    return PAD.t + (1 - v / yMax) * (H - PAD.t - PAD.b)
  }

  const path = $derived(series.map((s, i) => `${i ? 'L' : 'M'}${x(s.second).toFixed(1)},${y(s.wpm).toFixed(1)}`).join(' '))
  const errs = $derived(series.filter((s) => s.errors > 0))
  const xLabels = $derived.by(() => {
    if (n === 0) return []
    const mid = Math.round((n + 1) / 2)
    const set = [...new Set([1, mid, n])]
    return set.map((s) => ({ s, label: `${s} с` }))
  })

  let hover = $state<number | null>(null)
  let svg: SVGSVGElement | undefined = $state()
  function onMove(e: PointerEvent) {
    if (!svg || n === 0) return
    const r = svg.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    const t = n <= 1 ? 0 : (px - PAD.l) / (W - PAD.l - PAD.r)
    hover = Math.min(n - 1, Math.max(0, Math.round(t * (n - 1))))
  }
  const hv = $derived(hover === null ? null : series[hover])

  // Короткий count-up главного числа.
  let shownWpm = $state(0)
  $effect(() => {
    const target = Math.round(summary.wpm)
    if (prefersReducedMotion() || target === 0) {
      shownWpm = target
      return
    }
    const D = 600
    const start = performance.now()
    let raf = requestAnimationFrame(function step(t) {
      const k = Math.min(1, (t - start) / D)
      shownWpm = Math.round(target * easeOut(k))
      if (k < 1) raf = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(raf)
  })

  const secs = $derived(Math.round(summary.durationMs / 100) / 10)
  const rows = $derived([
    { k: 'Знаков в минуту', v: String(Math.round(summary.cpm)) },
    { k: 'Точность', v: `${Math.round(summary.accuracy)}%` },
    { k: 'Ошибки', v: String(summary.errors) },
    { k: 'Ровность темпа', v: `${Math.round(summary.consistency)}%` },
    { k: 'Время', v: `${secs.toLocaleString('ru-RU')} с` },
  ])
</script>

<section class="result" aria-labelledby="result-title">
  <div class="blk head" style:--i="0">
    <div class="flex items-baseline gap-4">
      <h2 id="result-title" class="text-num font-bold">{title}</h2>
      <p class="text-meta text-muted">{modeLabel}</p>
    </div>
    {#if source}
      <p class="source mt-1 text-ui text-muted">— {source}</p>
    {/if}
  </div>

  <div class="body">
    <div class="blk side" style:--i="1">
      <div class="tnum text-hero font-bold text-accent">
        <span aria-hidden="true">{shownWpm}</span><span class="sr-only">{Math.round(summary.wpm)}</span>
      </div>
      <p class="mt-1 text-meta text-muted">слов в минуту (WPM, знаков ÷ 5)</p>
      <dl class="tiles">
        {#each rows as r (r.k)}
          <div class="tile">
            <dt class="text-meta text-muted">{r.k}</dt>
            <dd class="tnum text-meta font-semibold">{r.v}</dd>
          </div>
        {/each}
      </dl>
    </div>

    <div class="right">
    <figure class="blk fig" style:--i="2">
      {#if n >= 2}
        <div class="plot" bind:clientWidth={boxW} bind:clientHeight={boxH}>
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <svg
            bind:this={svg}
            viewBox="0 0 {W} {H}"
            class="chart"
            role="img"
            aria-label="Темп по секундам, слов в минуту"
            onpointermove={onMove}
            onpointerleave={() => (hover = null)}
          >
            {#each yTicks as t (t)}
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} class="grid" />
              <text x={PAD.l - 8} y={y(t)} class="axis" text-anchor="end" dominant-baseline="middle">{t}</text>
            {/each}
            {#each xLabels as l (l.s)}
              <text x={x(l.s)} y={H - 6} class="axis" text-anchor={l.s === 1 ? 'start' : l.s === n ? 'end' : 'middle'}>{l.label}</text>
            {/each}

            <path d={path} class="line" pathLength="1" />

            {#each errs as e (e.second)}
              {@const cx = x(e.second)}
              {@const cy = Math.max(PAD.t - 6, y(e.wpm) - 12)}
              <g class="cross" transform="translate({cx} {cy})">
                <path d="M-4,-4 L4,4 M4,-4 L-4,4" />
              </g>
            {/each}

            {#if hv}
              <line x1={x(hv.second)} x2={x(hv.second)} y1={PAD.t} y2={H - PAD.b} class="cross-hair" />
              <circle cx={x(hv.second)} cy={y(hv.wpm)} r="4.5" class="dot" />
            {/if}
          </svg>
          {#if hv}
            <div class="tip text-meta" style:left="{(x(hv.second) / W) * 100}%">
              <b class="tnum">{hv.second} с</b> · <span class="tnum">{Math.round(hv.wpm)} WPM</span>{#if hv.errors > 0}
                · <span class="tnum">{hv.errors} {pluralRu(hv.errors, ['ошибка', 'ошибки', 'ошибок'])}</span>{/if}
            </div>
          {/if}
        </div>
        <figcaption class="mt-2 text-meta text-muted">
          Темп по секундам (сглажено за 3 с). <span class="text-error">×</span> — секунды, в которые были ошибки.
        </figcaption>
      {:else}
        <p class="text-meta text-muted">Забег слишком короткий для графика темпа.</p>
      {/if}
    </figure>

    <div class="blk heatcol min-w-0" style:--i="3">
      <ErrorHeatmap {keys} {layout} />
    </div>
    </div>
  </div>

  <div class="blk actions flex flex-wrap items-center gap-3" style:--i="4">
    <button type="button" class="btn primary text-ui font-semibold" onclick={() => onrestart(true)}>
      Новый текст
    </button>
    <button type="button" class="btn secondary text-ui font-semibold" onclick={() => onrestart(false)}>Повторить этот текст</button>
    <span class="ml-2 text-meta text-muted">Tab — новый текст</span>
    <div class="ml-auto"><SaveStatus {save} {onretry} {onlogin} /></div>
  </div>
</section>

<style>
  /*
   * Итог тянется по высоте до --fill-h (задаётся в App: ожидаемая высота «счётчики + текст +
   * клавиатура» экрана печати), чтобы его низ совпадал с низом клавиатуры. Свободную высоту
   * забирают график (flex) и плитки статистики; кнопки — внизу блока.
   * Раскладка: слева — главное число и плитки, справа — график, под ним полосой карта ошибок.
   */
  .result {
    --side: 260px;
    --heat-k: clamp(22px, 3.4vh, 36px);
    --heat-gap: clamp(3px, 0.45vh, 6px);
    --text-hero: clamp(2.75rem, 9vh, 6rem);
    display: flex;
    flex-direction: column;
    flex: none;
    min-height: min(100%, var(--fill-h, 0px));
  }
  @media (min-width: 1600px) {
    .result {
      --side: 320px;
    }
  }
  /* Большой и высокий экран: крупнее шрифты (число размеров прежнее — меняются значения токенов). */
  @media (min-width: 1600px) and (min-height: 880px) {
    .result {
      --text-meta: 0.875rem;
      --text-ui: 1rem;
      --text-num: 1.5rem;
    }
  }
  .head {
    margin-bottom: clamp(10px, 2.5vh, 32px);
  }
  .body {
    flex: 1 1 auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
  }
  @media (min-width: 768px) {
    .body {
      grid-template-columns: minmax(200px, var(--side)) minmax(0, 1fr);
      gap: 3rem;
    }
  }
  .side {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .tiles {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    gap: clamp(4px, 0.6vh, 8px);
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
  .right {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 1fr auto;
    gap: clamp(20px, 3.4vh, 40px);
    min-width: 0;
  }
  .fig {
    display: flex;
    flex-direction: column;
    min-width: 0;
    margin: 0;
  }
  /* Область графика: тянется на свободную высоту; svg заполняет её абсолютно (без обратной связи по размеру). */
  .plot {
    position: relative;
    flex: 1 1 auto;
    min-height: clamp(140px, 20vh, 200px);
  }
  .actions {
    margin-top: clamp(14px, 3vh, 40px);
  }

  /*
   * Широкое окно (≥1280): три колонки одной высоты — число и плитки | график | карта ошибок.
   * Высота итога фиксирована (--fill-h, но не больше строки), все треки — minmax(0, …), поэтому
   * содержимое не может раздвинуть блок: с ошибками и без высота одна и та же, скролла нет.
   * Без ошибок правая колонка занята строкой-сводкой, график и плитки стоят на тех же местах.
   * Ширина колонки карты — 13 клавиш (--heat-k от высоты окна); клавиша дополнительно
   * ограничена шириной и высотой колонки (container size query, см. ErrorHeatmap).
   */
  @media (min-width: 1280px) {
    .result {
      --heat-w: calc(var(--heat-k) * 13 + var(--heat-gap) * 12);
      height: min(100%, var(--fill-h, 100%));
      min-height: 460px;
    }
    .body {
      flex: 1 1 0;
      min-height: 0;
      grid-template-columns: var(--side) minmax(0, 1fr) var(--heat-w);
      grid-template-rows: minmax(0, 1fr);
      gap: 40px;
    }
    .right {
      display: contents;
    }
    .side,
    .fig {
      min-height: 0;
    }
    .tiles {
      min-height: 0;
    }
    .plot {
      min-height: 100px;
    }
    .heatcol {
      min-height: 0;
      overflow: hidden;
      container-type: size;
    }
  }
  /* Блоки итога появляются по очереди (stagger 50 мс). */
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
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  /* Линия темпа рисуется слева направо, метки ошибок проявляются следом. */
  @keyframes draw {
    from {
      stroke-dashoffset: 1;
    }
  }
  .chart {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    touch-action: none;
  }
  .grid {
    stroke: color-mix(in srgb, var(--color-faint) 40%, transparent);
    stroke-width: 1;
  }
  .axis {
    fill: var(--color-muted);
    font-size: var(--text-meta);
    font-variant-numeric: tabular-nums;
  }
  .line {
    stroke-dasharray: 1;
    animation: draw 700ms var(--ease-out) 160ms both;
    fill: none;
    stroke: var(--color-accent);
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .cross {
    animation: appear var(--dur) var(--ease-out) 600ms both;
  }
  .cross path {
    stroke: var(--color-error);
    stroke-width: 2;
    stroke-linecap: round;
  }
  .cross-hair {
    stroke: var(--color-faint);
    stroke-width: 1;
  }
  .dot {
    fill: var(--color-accent);
    stroke: var(--color-bg);
    stroke-width: 2;
  }
  .tip {
    position: absolute;
    top: -6px;
    transform: translate(-50%, -100%);
    white-space: nowrap;
    padding: 4px 8px;
    border-radius: 6px;
    background: var(--color-ink);
    color: var(--color-on-ink, #fff);
    pointer-events: none;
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
  .secondary {
    background: var(--color-sunken);
    color: var(--color-ink);
  }
  .secondary:hover {
    opacity: 0.8;
  }
  .source {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
