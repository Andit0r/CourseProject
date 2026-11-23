<script lang="ts">
  // Столбцы средней скорости по дням. SVG рисует только сетку и столбцы (растягивается по ширине),
  // подписи осей и подсказка — HTML, чтобы шрифт не масштабировался вместе с графиком.
  import { fadeOnly } from '../lib/motion'
  import { radioStep } from '../lib/themeRadio'
  import { chartScale, dayTitle, formatWpm, latestFilled, parseDateKey, runsCount, type DaySlot } from '../lib/stats'

  let { slots }: { slots: DaySlot[] } = $props()

  const n = $derived(slots.length)
  const scale = $derived(chartScale(slots.map((s) => s.avgWpm)))
  const latest = $derived(latestFilled(slots))
  /** Высота столбца в процентах области графика. */
  const pct = (v: number) => Math.max(0, Math.min(100, (v / scale.max) * 100))

  let hover = $state<number | null>(null)
  let focusIdx = $state<number | null>(null)
  /** Единственная точка табуляции: свежий день (или последний). */
  const tabIdx = $derived(focusIdx ?? (latest >= 0 ? latest : n - 1))
  let hitsEl: HTMLDivElement | undefined = $state()

  function onKey(e: KeyboardEvent, i: number) {
    const next = radioStep(e.key, i, n)
    if (next === null) return
    e.preventDefault()
    focusIdx = next
    hitsEl?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus()
  }

  const hv = $derived(hover === null ? null : slots[hover])
  const tipShift = $derived(hover === null ? '-50%' : hover <= 1 ? '-18%' : hover >= n - 2 ? '-82%' : '-50%')

  function describe(s: DaySlot): string {
    return s.empty ? `${dayTitle(s.date)}: тренировок не было` : `${dayTitle(s.date)}: ${formatWpm(s.avgWpm)} зн/мин ÷ 5, ${runsCount(s.count)}`
  }
</script>

<div class="chart">
  <div class="ylabels" aria-hidden="true">
    {#each scale.ticks as t (t)}
      <span class="tnum text-meta" style:top="{100 - pct(t)}%">{t}</span>
    {/each}
  </div>

  <div class="plot">
    <svg viewBox="0 0 {n * 10} 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {#each scale.ticks as t (t)}
        <line x1="0" x2={n * 10} y1={100 - pct(t)} y2={100 - pct(t)} class="grid" vector-effect="non-scaling-stroke" />
      {/each}
      {#each slots as s, i (s.date)}
        {@const h = s.empty ? 0.8 : Math.max(0.8, pct(s.avgWpm))}
        <rect
          x={i * 10 + 2.2}
          y={100 - h}
          width="5.6"
          height={h}
          class="bar"
          class:empty={s.empty}
          class:latest={i === latest}
          class:on={i === hover && !s.empty}
          style:--i={i}
        />
      {/each}
    </svg>

    <div class="hits" bind:this={hitsEl} style:grid-template-columns="repeat({n}, minmax(0, 1fr))">
      {#each slots as s, i (s.date)}
        <button
          type="button"
          class="hit"
          tabindex={i === tabIdx ? 0 : -1}
          aria-label={describe(s)}
          onpointerenter={() => (hover = i)}
          onpointerleave={() => (hover = null)}
          onfocus={() => {
            hover = i
            focusIdx = i
          }}
          onblur={() => (hover = null)}
          onkeydown={(e) => onKey(e, i)}
        ></button>
      {/each}
    </div>

    {#if hv && hover !== null}
      {@const top = 100 - (hv.empty ? 0 : pct(hv.avgWpm))}
      <div
        class="tip text-meta"
        style:left="{((hover + 0.5) / n) * 100}%"
        style:top="{top}%"
        style:--tx={tipShift}
        aria-hidden="true"
        in:fadeOnly={{ duration: 120 }}
      >
        <b>{dayTitle(hv.date)}</b><br />
        {#if hv.empty}
          без тренировок
        {:else}
          <span class="tnum">{formatWpm(hv.avgWpm)} зн/мин ÷ 5 · {runsCount(hv.count)}</span>
        {/if}
      </div>
    {/if}
  </div>

  <div></div>
  <div class="xlabels" aria-hidden="true" style:grid-template-columns="repeat({n}, minmax(0, 1fr))">
    {#each slots as s, i (s.date)}
      <span class="tnum text-meta" class:strong={i === latest || i === hover}>{parseDateKey(s.date).getDate()}</span>
    {/each}
  </div>
</div>

<table class="sr-only">
  <caption>Средняя скорость по дням, знаков в минуту ÷ 5</caption>
  <thead>
    <tr><th scope="col">Дата</th><th scope="col">Скорость</th><th scope="col">Забегов</th></tr>
  </thead>
  <tbody>
    {#each slots as s (s.date)}
      <tr>
        <th scope="row">{dayTitle(s.date)}</th>
        <td>{s.empty ? '—' : formatWpm(s.avgWpm)}</td>
        <td>{s.count}</td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  .chart {
    display: grid;
    grid-template-columns: 32px minmax(0, 1fr);
    grid-template-rows: clamp(140px, 24vh, 220px) auto;
    column-gap: 8px;
    row-gap: 8px;
    padding-top: 10px;
  }
  .ylabels {
    position: relative;
  }
  .ylabels span {
    position: absolute;
    right: 0;
    transform: translateY(-50%);
    color: var(--color-muted);
    line-height: 1;
  }
  .plot {
    position: relative;
    min-width: 0;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .grid {
    stroke: color-mix(in srgb, var(--color-faint) 40%, transparent);
    stroke-width: 1;
  }

  /* Один цвет: свежий день — акцент, остальные — приглушённый акцент. */
  .bar {
    fill: color-mix(in srgb, var(--color-accent) 32%, var(--color-surface));
    transform-box: fill-box;
    transform-origin: 50% 100%;
    animation: grow var(--dur-slow) var(--ease-out) both;
    animation-delay: calc(var(--i, 0) * 28ms);
  }
  .bar.latest,
  .bar.on {
    fill: var(--color-accent);
  }
  .bar.empty {
    fill: var(--color-sunken);
  }
  @keyframes grow {
    from {
      transform: scaleY(0);
    }
  }

  .hits {
    position: absolute;
    inset: 0;
    display: grid;
  }
  .hit {
    border-radius: 6px;
    cursor: default;
  }
  .hit:focus-visible {
    outline-offset: 0;
  }

  .tip {
    position: absolute;
    z-index: 2;
    transform: translate(var(--tx, -50%), calc(-100% - 8px));
    white-space: nowrap;
    padding: 6px 10px;
    border-radius: 8px;
    background: var(--color-ink);
    color: var(--color-on-ink, #fff);
    pointer-events: none;
    line-height: 1.4;
  }

  .xlabels {
    display: grid;
    text-align: center;
  }
  .xlabels span {
    color: var(--color-muted);
  }
  .xlabels span.strong {
    color: var(--color-ink);
    font-weight: 600;
  }

  @media (prefers-reduced-motion: reduce) {
    .bar {
      animation: none;
    }
  }
</style>
