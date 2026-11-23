<script lang="ts">
  import type { Snippet } from 'svelte'
  import {
    SECONDS_PRESETS,
    WORDS_PRESETS,
    QUOTE_LENS,
    CODE_LANGS,
    type CodeLang,
    type ModeKind,
    type QuoteLen,
  } from '../lib/settings.svelte'
  import { CODE_LANG_LABEL, QUOTE_LEN_LABEL } from '../lib/quotes'
  import { DIFFICULTIES, DIFFICULTY_LABEL, type Difficulty } from '../lib/survival'
  import type { Lang } from '../lib/texts'
  import { rise } from '../lib/motion'

  let {
    mode,
    option,
    lang,
    quoteLen,
    codeLang,
    difficulty,
    onmode,
    onoption,
    onlang,
    onquotelen,
    oncodelang,
    ondifficulty,
    settings,
  }: {
    mode: ModeKind
    option: number
    lang: Lang
    quoteLen: QuoteLen
    codeLang: CodeLang
    difficulty: Difficulty
    onmode: (m: ModeKind) => void
    onoption: (v: number) => void
    onlang: (l: Lang) => void
    onquotelen: (v: QuoteLen) => void
    oncodelang: (v: CodeLang) => void
    ondifficulty: (v: Difficulty) => void
    settings: Snippet
  } = $props()

  const modes: { id: ModeKind | null; label: string }[] = [
    { id: 'time', label: 'Время' },
    { id: 'words', label: 'Слова' },
    { id: 'quotes', label: 'Цитаты' },
    { id: 'code', label: 'Код' },
    { id: 'survival', label: 'Выживание' },
    { id: 'errors', label: 'Работа над ошибками' },
  ]

  // Чипы параметров текущего режима: значение, подпись, выбран ли, что делать по клику.
  type Chip = { key: string; label: string; checked: boolean; pick: () => void; num?: boolean }
  const group = $derived.by((): { label: string; chips: Chip[] } => {
    switch (mode) {
      case 'time':
        return {
          label: 'Секунд',
          chips: SECONDS_PRESETS.map((o) => ({ key: String(o), label: String(o), checked: option === o, pick: () => onoption(o), num: true })),
        }
      case 'words':
      case 'errors':
        return {
          label: 'Слов',
          chips: WORDS_PRESETS.map((o) => ({ key: String(o), label: String(o), checked: option === o, pick: () => onoption(o), num: true })),
        }
      case 'quotes':
        return {
          label: 'Длина',
          chips: QUOTE_LENS.map((q) => ({ key: q, label: QUOTE_LEN_LABEL[q], checked: quoteLen === q, pick: () => onquotelen(q) })),
        }
      case 'code':
        return {
          label: 'Язык',
          chips: CODE_LANGS.map((c) => ({ key: c, label: CODE_LANG_LABEL[c], checked: codeLang === c, pick: () => oncodelang(c) })),
        }
      case 'survival':
        return {
          label: 'Скорость слов',
          chips: DIFFICULTIES.map((d) => ({ key: d, label: DIFFICULTY_LABEL[d], checked: difficulty === d, pick: () => ondifficulty(d) })),
        }
    }
  })
  // У кода свой язык (C#/JS/…), переключатель RU/EN не нужен.
  const showLang = $derived(mode !== 'code')

  // Плашка-индикатор под активным режимом: едет через transform, ширина ставится сразу.
  const buttons: Record<string, HTMLButtonElement | undefined> = $state({})
  let plateX = $state(0)
  let plateW = $state(0)
  let trackW = $state(0)
  let ready = $state(false)

  $effect(() => {
    void trackW
    const el = buttons[mode]
    if (!el) return
    plateX = el.offsetLeft
    plateW = el.offsetWidth
    // первая расстановка — без анимации
    if (!ready) requestAnimationFrame(() => (ready = true))
  })

  function onModeKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const active = modes.filter((m) => m.id).map((m) => m.id as ModeKind)
    const i = active.indexOf(mode)
    const next = active[(i + (e.key === 'ArrowRight' ? 1 : active.length - 1)) % active.length]
    onmode(next)
    buttons[next]?.focus()
  }
</script>

<div class="mt flex flex-wrap items-center gap-x-4 gap-y-2">
  <div class="track" role="tablist" aria-label="Режим" tabindex="-1" bind:clientWidth={trackW} onkeydown={onModeKey}>
    <span class="plate" class:ready style:width="{plateW}px" style:transform="translateX({plateX}px)" aria-hidden="true"></span>
    {#each modes as m (m.label)}
      {#if m.id}
        <button
          bind:this={buttons[m.id]}
          type="button"
          role="tab"
          aria-selected={mode === m.id}
          tabindex={mode === m.id ? 0 : -1}
          class="seg text-ui"
          class:active={mode === m.id}
          onclick={() => onmode(m.id as ModeKind)}>{m.label}</button
        >
      {:else}
        <span class="seg soon text-ui" role="tab" aria-disabled="true" aria-selected="false" title="Скоро">{m.label}</span>
      {/if}
    {/each}
  </div>

  <div class="opts ml-auto flex items-center gap-4">
    {#key group.label}
      <div class="chips flex items-center gap-1" role="radiogroup" aria-label={group.label} in:rise={{ x: 6, y: 0, duration: 220 }}>
        <!-- У цитат и кода подписи чипов говорят сами за себя — экономим ширину строки. -->
        <span class="mr-1 text-meta text-muted" class:sr-only={mode === 'quotes' || mode === 'code' || mode === 'survival'}>{group.label}</span>
        {#each group.chips as c (c.key)}
          <button type="button" role="radio" aria-checked={c.checked} class="chip text-meta" class:tnum={c.num} onclick={c.pick}
            >{c.label}</button
          >
        {/each}
      </div>
    {/key}

    {#if showLang}
      <span class="sep" aria-hidden="true"></span>

      <div class="chips flex items-center gap-1" role="radiogroup" aria-label="Язык текста">
        <button type="button" role="radio" aria-checked={lang === 'ru'} class="chip text-meta" onclick={() => onlang('ru')}>RU</button>
        <button type="button" role="radio" aria-checked={lang === 'en'} class="chip text-meta" onclick={() => onlang('en')}>EN</button>
      </div>
    {/if}

    {@render settings()}
  </div>
</div>

<style>
  /* Режимы — главный выбор: сегментированный переключатель с едущей плашкой. */
  .track {
    position: relative;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px;
    border-radius: 12px;
    background: var(--color-sunken);
  }
  .track:focus {
    outline: none;
  }
  .plate {
    position: absolute;
    left: 0;
    top: 4px;
    bottom: 4px;
    border-radius: 9px;
    background: var(--color-surface);
  }
  .plate.ready {
    transition: transform var(--dur) var(--ease-out);
  }
  .seg {
    position: relative;
    z-index: 1;
    padding: 6px 14px;
    border-radius: 9px;
    font-weight: 600;
    color: var(--color-muted);
    white-space: nowrap;
  }
  button.seg {
    transition: transform 100ms ease;
  }
  button.seg:hover {
    color: var(--color-ink);
  }
  button.seg:active {
    transform: scale(0.97);
  }
  .seg.active,
  .seg.active:hover {
    color: var(--color-accent);
  }
  .seg.soon {
    font-weight: 500;
    color: var(--color-faint);
    cursor: not-allowed;
  }

  /* Параметры (секунды/слова, язык) — второстепенные чипы: без подложки-трека. */
  .chip {
    min-width: 32px;
    padding: 4px 8px;
    border-radius: 7px;
    font-weight: 600;
    color: var(--color-muted);
    transition: transform 100ms ease;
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

  /*
   * Раскладка строки без прыжков. Вкладки прижаты к левому краю колонки, параметры — к правому
   * (ml-auto). Самый широкий набор параметров («Цитаты») вместе с вкладками занимает ~1010 px,
   * поэтому уже 1100 px окна параметры всегда стоят на второй строке, независимо от режима:
   * высота строки и положение вкладок не зависят от того, какой режим выбран.
   */
  @media (max-width: 1099px) {
    .opts {
      flex-basis: 100%;
      margin-left: 0;
    }
  }
  /* Узкий экран: вкладки и чипы переносятся, плашка скрыта (она рассчитана на одну строку). */
  @media (max-width: 900px) {
    .track {
      flex-wrap: wrap;
      row-gap: 2px;
      max-width: 100%;
    }
    .plate {
      display: none;
    }
    .seg {
      padding: 6px 9px;
      font-size: 0.8125rem;
    }
    .seg.active {
      background: var(--color-surface);
    }
    .opts,
    .chips {
      flex-wrap: wrap;
      row-gap: 8px;
    }
    .opts {
      align-content: flex-start;
    }
  }
  /*
   * Телефон: параметры «Цитат»/«Выживания» не влезают в одну строку, «Времени» — влезают.
   * Резервируем две строки (2 × 36 px шестерёнки + зазор), чтобы контент ниже не прыгал.
   */
  @media (max-width: 479px) {
    .opts {
      min-height: 80px;
    }
  }
</style>
