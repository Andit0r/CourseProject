<script lang="ts">
  import { FINGER_NAMES, LAYOUTS, type KeyDef, type KeyHint, type LayoutId } from '../lib/layouts'

  let {
    layout: layoutId,
    hint,
    showFinger,
    pressed,
  }: {
    layout: LayoutId
    hint: KeyHint | null
    showFinger: boolean
    pressed: { id: string; ok: boolean; n: number } | null
  } = $props()

  const layout = $derived(LAYOUTS[layoutId])
  // В режиме «Код» на клавишах со знаками видны оба слоя: верхний (с Shift) и нижний.
  const dual = $derived(layoutId === 'code')
  const shiftLayer = $derived(dual && hint?.shiftKey != null)

  const isLetter = (ch: string) => /\p{L}/u.test(ch)
  const twoLayer = (k: KeyDef) => dual && !k.service && k.base !== ' ' && !isLetter(k.base) && k.shift !== k.base

  function keyName(h: KeyHint): string {
    if (h.key.id === 'space') return 'Пробел'
    const k = h.key.label
    if (!h.shiftKey) return k
    // Для знаков в коде называем и сам символ: «Shift + [ → {».
    return dual && !isLetter(h.key.base) ? `Shift + ${k} → ${h.key.shift}` : `Shift + ${k}`
  }

  // Мигание нажатой клавиши: сбрасываем класс через короткий таймер.
  let flashId = $state<string | null>(null)
  let flashOk = $state(true)
  $effect(() => {
    if (!pressed) return
    flashId = pressed.id
    flashOk = pressed.ok
    void pressed.n
    const t = setTimeout(() => (flashId = null), 110)
    return () => clearTimeout(t)
  })
</script>

<div class="kb-wrap">
  <p class="label text-meta text-muted" aria-live="polite">
    {#if hint}
      Следующая клавиша <b class="text-ink">{keyName(hint)}</b>{#if showFinger}&nbsp;— {FINGER_NAMES[hint.finger]}{#if hint.shiftKey}, Shift — {FINGER_NAMES[hint.shiftKey.finger]}{/if}{/if}
    {:else}
      &nbsp;
    {/if}
  </p>
  <div class="kb" class:dual class:shift-layer={shiftLayer} aria-hidden="true">
    {#each layout.rows as row, r (r)}
      <div class="row">
        {#each row as k (k.id)}
          {@const next = hint?.key.id === k.id || hint?.shiftKey?.id === k.id}
          {@const zone = showFinger && !next && hint !== null && hint.finger !== 'thumb' && k.finger === hint.finger}
          <span
            class="key text-ui"
            class:next
            class:zone
            class:wide={(k.w ?? 1) > 1}
            class:press={flashId === k.id}
            class:press-bad={flashId === k.id && !flashOk}
            class:service={k.service}
            class:home={k.id === '2-3' || k.id === '2-6'}
            style:--w={k.w ?? 1}
            >{#if twoLayer(k)}<span class="up">{k.shift}</span><span class="down">{k.base}</span>{:else}{k.label}{/if}</span
          >
        {/each}
      </div>
    {/each}
  </div>
</div>

<style>
  .kb-wrap {
    --k: clamp(28px, 5.4vh, 46px);
    --gap: clamp(4px, 0.7vh, 7px);
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .label {
    margin-bottom: clamp(6px, 1.3vh, 14px);
    min-height: 1.35em;
  }
  .kb {
    display: flex;
    flex-direction: column;
    gap: var(--gap);
    align-items: center;
  }
  .row {
    display: flex;
    gap: var(--gap);
  }
  .key {
    display: grid;
    place-items: center;
    position: relative;
    width: calc(var(--k) * 1.08 * var(--w) + var(--gap) * (var(--w) - 1));
    height: var(--k);
    border-radius: 8px;
    background: var(--color-surface);
    color: var(--color-ink);
    font-weight: 500;
    user-select: none;
    transition:
      transform 90ms ease,
      opacity 90ms ease;
  }
  .key.wide,
  .key.service {
    color: var(--color-muted);
    font-size: var(--text-meta);
  }
  /* Два слоя на клавишах со знаками (режим «Код»): сверху символ с Shift, снизу без. */
  .up,
  .down {
    position: absolute;
    left: 0;
    right: 0;
    text-align: center;
    line-height: 1;
    transition: opacity var(--dur-fast) var(--ease-out);
  }
  .up {
    top: 16%;
    font-size: 0.78em;
    opacity: 0.55;
  }
  .down {
    bottom: 16%;
  }
  .shift-layer .up {
    opacity: 1;
  }
  .shift-layer .down {
    opacity: 0.45;
  }
  .key.next .up,
  .key.next .down {
    opacity: 1;
  }
  .dual .key {
    font-size: calc(var(--text-ui) * 0.92);
  }
  .dual .key.service {
    font-size: var(--text-meta);
  }
  .key.home::after {
    content: '';
    position: absolute;
    bottom: 18%;
    width: 22%;
    height: 2px;
    border-radius: 1px;
    background: currentColor;
    opacity: 0.45;
  }
  .key.zone {
    background: var(--color-accent-soft);
  }
  .key.next {
    background: var(--color-accent);
    color: var(--color-on-accent, #fff);
    font-weight: 700;
  }
  .key.press {
    transform: scale(0.92);
  }
  .key.press-bad {
    opacity: 0.55;
  }
</style>
