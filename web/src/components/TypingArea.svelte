<script lang="ts">
  import type { CaretStyle, TextSize } from '../lib/settings.svelte'
  import type { Status } from '../lib/typing.svelte'
  import { rise } from '../lib/motion'

  let {
    target,
    input,
    status,
    caret,
    textSize,
    focused,
    layoutWarning,
    onactivate,
    textKey = 0,
    code = false,
  }: {
    target: string
    input: string
    status: Status
    caret: CaretStyle
    textSize: TextSize
    focused: boolean
    layoutWarning: string | null
    onactivate: () => void
    /** Меняется при новом тексте/рестарте — новый текст коротко проявляется. */
    textKey?: number
    /** Режим «Код»: переносы строк и отступы сохраняются, моноширинный шрифт, окно ~6 строк. */
    code?: boolean
  } = $props()

  // «Код»: текст режется на строки; символ перевода строки рисуется значком ↵ в конце строки.
  type CodeLine = { start: number; text: string; nl: boolean }
  const lines = $derived.by(() => {
    if (!code) return []
    const out: CodeLine[] = []
    let i = 0
    const parts = target.split('\n')
    parts.forEach((text, k) => {
      const nl = k < parts.length - 1
      out.push({ start: i, text, nl })
      i += text.length + (nl ? 1 : 0)
    })
    return out
  })

  // Текст разбит на слова, чтобы перенос строк шёл только по пробелам.
  type Chunk = { start: number; text: string; space: boolean }
  const chunks = $derived.by(() => {
    const out: Chunk[] = []
    let i = 0
    for (const part of target.split(/( )/)) {
      if (part.length === 0) continue
      out.push({ start: i, text: part, space: part === ' ' })
      i += part.length
    }
    return out
  })

  const pos = $derived(input.length)

  let inner: HTMLDivElement | undefined = $state()
  let caretX = $state(0)
  let caretY = $state(0)
  let caretW = $state(0)
  let caretH = $state(0)
  let shift = $state(0)
  let boxW = $state(0)
  // Пересчёт курсора, когда меняются метрики шрифта: догрузка веб-шрифта, смена высоты окна (vh).
  let layoutTick = $state(0)
  $effect(() => {
    const bump = () => layoutTick++
    window.addEventListener('resize', bump)
    document.fonts?.addEventListener('loadingdone', bump)
    document.fonts?.ready.then(bump)
    return () => {
      window.removeEventListener('resize', bump)
      document.fonts?.removeEventListener('loadingdone', bump)
    }
  })

  // Положение курсора и прокрутка строк: держим текущую строку второй из трёх
  // (в коде — третьей из шести, чтобы был виден контекст выше).
  $effect(() => {
    void pos
    void target
    void code
    void textSize
    void boxW
    void layoutTick
    if (!inner) return
    const chars = inner.querySelectorAll<HTMLElement>('[data-i]')
    if (chars.length === 0) return
    const atEnd = pos >= chars.length
    const el = chars[Math.min(pos, chars.length - 1)]
    const lh = parseFloat(getComputedStyle(inner).lineHeight) || el.offsetHeight
    const fs = parseFloat(getComputedStyle(inner).fontSize)
    caretX = atEnd ? el.offsetLeft + el.offsetWidth : el.offsetLeft
    caretH = fs * 1.15
    caretY = el.offsetTop + (lh - caretH) / 2
    caretW = atEnd ? fs * 0.5 : Math.max(el.offsetWidth, fs * 0.3)
    const line = Math.round(el.offsetTop / lh)
    if (code) {
      const total = Math.round(inner.offsetHeight / lh)
      shift = Math.max(0, Math.min(line - 2, total - CODE_ROWS)) * lh
    } else shift = Math.max(0, line - 1) * lh
  })

  const block = (e: Event) => e.preventDefault()

  const CODE_ROWS = 6
  const blink = $derived(status === 'idle' || status === 'paused')
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="area size-{textSize}" class:code class:paused={status === 'paused'} onclick={onactivate} bind:clientWidth={boxW}>
  {#key textKey}
  <!-- Целевой текст нельзя выделить, скопировать или утащить (защита от вставки в поле ввода). -->
  <div
    class="box"
    aria-hidden="true"
    in:rise={{ y: 4, duration: 220 }}
    oncopy={block}
    oncut={block}
    oncontextmenu={block}
    onselectstart={block}
    ondragstart={block}
  >
    <div class="inner" bind:this={inner} style:transform="translateY({-shift}px)">
      <span
        class="caret caret-{caret}"
        class:blink
        class:hidden={!focused && status !== 'running'}
        style:transform="translate({caretX}px, {caretY}px)"
        style:width={caret === 'line' ? null : `${caretW}px`}
        style:height={caret === 'underline' ? null : `${caretH}px`}
      ></span>
      {#if code}
        {#each lines as l (l.start)}
          <div class="ln"
            >{#each l.text as ch, j (j)}{@const i = l.start + j}<span
                data-i={i}
                class={i < pos ? (input[i] === ch ? 'ok' : 'bad') : 'todo'}>{ch}</span
              >{/each}{#if l.nl}{@const i = l.start + l.text.length}<span
                data-i={i}
                class="nl {i < pos ? (input[i] === '\n' ? 'ok' : 'bad') : 'todo'}">↵</span
              >{/if}</div
          >
        {/each}
      {:else}
        {#each chunks as c (c.start)}
          <span class={c.space ? 'sp' : 'word'}
            >{#each c.text as ch, j (j)}{@const i = c.start + j}<span
                data-i={i}
                class={i < pos ? (input[i] === ch ? 'ok' : 'bad') : 'todo'}>{ch}</span
              >{/each}</span
          >
        {/each}
      {/if}
    </div>
  </div>
  {/key}

  <span class="sr-only" aria-live="polite">
    {status === 'paused' ? 'Пауза' : ''}
  </span>

  <div class="hint text-meta">
    {#if layoutWarning}
      <span class="warn">{layoutWarning}</span>
    {:else if status === 'paused'}
      <span class="text-ink font-semibold">Пауза.</span> Esc или любая клавиша — продолжить · Tab — начать заново
    {:else if !focused && status !== 'finished'}
      Нажмите на текст или любую клавишу, чтобы печатать
    {:else}
      {code ? 'Enter — перенос строки, отступ ставится сам · ' : ''}Tab — начать заново · Esc — пауза
    {/if}
  </div>
</div>

<style>
  .area {
    position: relative;
    cursor: text;
    --lh: 1.6;
  }
  .size-s {
    --type-size: clamp(1.25rem, 2.9vh, 1.75rem);
  }
  .size-m {
    --type-size: clamp(1.5rem, 3.6vh, 2.5rem);
  }
  .size-l {
    --type-size: clamp(1.75rem, 4.5vh, 3.125rem);
  }
  .box {
    height: calc(var(--type-size) * var(--lh) * 3);
    overflow: hidden;
    -webkit-user-select: none;
    user-select: none;
  }

  /* «Код»: моноширинный шрифт (это настоящий код), мельче и плотнее, окно из шести строк. */
  .code {
    --lh: 1.5;
  }
  .code.size-s {
    --type-size: clamp(0.875rem, 1.95vh, 1.125rem);
  }
  .code.size-m {
    --type-size: clamp(0.9375rem, 2.2vh, 1.3125rem);
  }
  .code.size-l {
    --type-size: clamp(1rem, 2.55vh, 1.5rem);
  }
  .code .box {
    height: calc(var(--type-size) * var(--lh) * 6);
    padding: 0 4px;
    margin: 0 -4px;
  }
  .code .inner {
    font-family: ui-monospace, 'Cascadia Mono', 'Cascadia Code', Consolas, 'SF Mono', Menlo, monospace;
    font-weight: 500;
    letter-spacing: 0;
    counter-reset: ln;
  }
  /* Строка не позиционирована: offsetTop символов считается от .inner (по нему ставится курсор). */
  .ln {
    padding-left: 3.25ch;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    min-height: calc(var(--type-size) * var(--lh));
  }
  .ln::before {
    counter-increment: ln;
    content: counter(ln);
    display: inline-block;
    width: 2.25ch;
    margin-left: -3.25ch;
    margin-right: 1ch;
    text-align: right;
    color: var(--color-faint);
    opacity: 0.6;
    font-weight: 400;
  }
  .nl {
    opacity: 0.45;
    font-size: 0.8em;
    padding-left: 0.15em;
  }
  .nl.ok {
    opacity: 0;
  }
  .nl.bad {
    opacity: 1;
    text-decoration: none;
    background: color-mix(in srgb, var(--color-error) 18%, transparent);
    border-radius: 3px;
  }
  .code .bad {
    text-underline-offset: 0.25em;
  }
  .inner {
    position: relative;
    font-size: var(--type-size);
    line-height: var(--lh);
    font-weight: 600;
    isolation: isolate;
    letter-spacing: 0.01em;
    transition: transform 180ms ease, opacity 160ms ease;
  }
  .paused .inner {
    opacity: 0.35;
  }
  .word {
    white-space: nowrap;
  }
  .sp {
    white-space: pre-wrap;
  }
  .todo {
    color: var(--color-faint);
  }
  .ok {
    color: var(--color-ink);
  }
  .bad {
    color: var(--color-error);
    text-decoration: underline wavy var(--color-error);
    text-decoration-thickness: 1.5px;
    text-underline-offset: 0.22em;
  }
  .sp .bad {
    text-decoration: none;
    background: color-mix(in srgb, var(--color-error) 18%, transparent);
    border-radius: 3px;
  }

  .caret {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
    background: var(--color-accent);
    border-radius: 1px;
    transition:
      transform 90ms ease-out,
      opacity 120ms ease;
    z-index: 1;
  }
  .caret-line {
    width: 2px;
  }
  .caret-block {
    background: var(--color-accent-soft);
    z-index: -1;
    border-radius: 3px;
  }
  .caret-underline {
    height: 3px;
    margin-top: calc(var(--type-size) * 1.15);
  }
  .caret.blink {
    animation: blink 1s steps(1) infinite;
  }
  .caret.hidden {
    opacity: 0;
    animation: none;
  }
  @keyframes blink {
    50% {
      opacity: 0;
    }
  }

  .hint {
    margin-top: clamp(6px, 1.4vh, 14px);
    color: var(--color-muted);
    min-height: 1.35em;
  }
  .warn {
    color: var(--color-error);
    font-weight: 600;
  }
</style>
