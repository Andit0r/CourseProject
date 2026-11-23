<script lang="ts">
  import { buildHeatmap, missLabel, summarize } from '../lib/heatmap'
  import type { LayoutId } from '../lib/layouts'
  import type { Keystroke } from '../lib/metrics'

  let { keys, layout }: { keys: Keystroke[]; layout: LayoutId } = $props()

  const map = $derived(buildHeatmap(keys, layout))
  const text = $derived(summarize(map))
  const has = $derived(map.ranked.length > 0)
  /** Клавиш в самом длинном ряду — по нему размер клавиши подгоняется под ширину блока. */
  const cols = $derived(Math.max(1, ...map.rows.map((r) => r.length)))

  /** Цвет не единственный носитель: числа и текст; здесь — только заливка. */
  function fill(level: number): string | undefined {
    return level > 0 ? `color-mix(in srgb, var(--color-error) ${Math.round(level * 100)}%, var(--color-surface))` : undefined
  }
  // Порядковый номер клавиши для stagger (сквозной по рядам, с потолком).
  const delay = (r: number, c: number) => Math.min(r * 14 + c, 40) * 12
</script>

<div class="heat" style:--cols={cols} style:--rows={Math.max(1, map.rows.length)}>
 <div class="inner" class:has>
  <div class="about">
    <h3 class="text-ui font-semibold">Где вы ошибаетесь</h3>
    <p class="mt-1 text-meta text-muted">
      <span>{text}</span>{#if has}{' '}<span>Чем темнее клавиша, тем больше ошибок.</span>{/if}
    </p>
  </div>

  {#if has}
    <div class="kb" role="group" aria-label="Ошибки по клавишам: {map.ranked.map(missLabel).join('; ')}">
      <div class="grid" aria-hidden="true">
        {#each map.rows as row, r (r)}
          <div class="row">
            {#each row as c, i (c.key.id)}
              <span
                class="key"
                class:hot={c.level > 0.55}
                title={c.misses > 0 ? missLabel(c) : undefined}
                style:background-color={fill(c.level)}
                style:animation-delay="{delay(r, i)}ms"
                >{c.label}{#if c.misses > 0}<sup class="n tnum">{c.misses}</sup>{/if}</span
              >
            {/each}
          </div>
        {/each}
      </div>
    </div>
    <table class="sr-only">
      <caption>Ошибки по клавишам</caption>
      <thead><tr><th>Клавиша</th><th>Ошибок</th></tr></thead>
      <tbody>
        {#each map.ranked as c (c.key.id)}
          <tr><td>{c.key.base}</td><td>{c.misses}</td></tr>
        {/each}
      </tbody>
    </table>
  {/if}
 </div>
</div>

<style>
  /*
   * Размер клавиши задаёт родитель (--heat-k, обычно от высоты окна), но не больше, чем
   * позволяет ширина блока (container query): карта никогда не вылезает за свой блок.
   */
  .heat {
    min-width: 0;
    container-type: inline-size;
  }
  /*
   * 100cqb — высота ближайшего контейнера с size-containment (колонка карты в итоге на ≥1280);
   * вне такого контейнера это высота окна, и ограничение по высоте фактически не действует.
   * 96px — заголовок и сводка (не больше трёх строк, см. .about p) с отступами.
   */
  .inner {
    --gap: var(--heat-gap, 3px);
    --k: min(
      var(--heat-k, 26px),
      calc((100cqi - var(--gap) * (var(--cols) - 1)) / var(--cols)),
      calc((100cqb - 96px - var(--gap) * (var(--rows) - 1)) / var(--rows))
    );
  }
  .about p {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
  }
  .kb {
    margin-top: 12px;
  }
  /* Широкий блок: пояснение слева, карта справа, одной полосой (под графиком итога). */
  @container (min-width: 640px) {
    .inner.has {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: start;
      column-gap: 32px;
      --k: min(var(--heat-k, 26px), calc((100cqi - 272px - var(--gap) * (var(--cols) - 1)) / var(--cols)));
    }
    .inner.has .about {
      max-width: 320px;
    }
    .inner.has .kb {
      margin-top: 0;
    }
  }
  .grid {
    display: flex;
    flex-direction: column;
    gap: var(--gap);
    align-items: flex-start;
  }
  .row {
    display: flex;
    gap: var(--gap);
  }
  .key {
    position: relative;
    display: grid;
    place-items: center;
    width: var(--k);
    height: var(--k);
    border-radius: 6px;
    background: var(--color-surface);
    color: var(--color-ink);
    font-size: var(--text-meta);
    font-weight: 500;
    user-select: none;
    animation: appear var(--dur) var(--ease-out) both;
  }
  .key.hot {
    color: var(--color-on-accent, #fff);
  }
  .n {
    position: absolute;
    top: 1px;
    right: 3px;
    font-size: calc(var(--text-meta) * 0.75);
    line-height: 1;
    font-weight: 700;
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  @media (max-width: 420px) {
    .grid {
      --k: 22px;
      --gap: 2px;
    }
  }
</style>
