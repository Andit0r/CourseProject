<script lang="ts">
  import { rise } from '../lib/motion'
  import { prefs, savePrefs, type CaretStyle, type TextSize } from '../lib/settings.svelte'

  let { open = $bindable(false) }: { open: boolean } = $props()

  let root: HTMLDivElement | undefined = $state()
  let gear: HTMLButtonElement | undefined = $state()

  const sizes: { v: TextSize; label: string }[] = [
    { v: 's', label: 'Мелкий' },
    { v: 'm', label: 'Средний' },
    { v: 'l', label: 'Крупный' },
  ]
  const carets: { v: CaretStyle; label: string }[] = [
    { v: 'line', label: 'Черта' },
    { v: 'block', label: 'Блок' },
    { v: 'underline', label: 'Снизу' },
  ]
  type BoolKey = 'showKeyboard' | 'showFinger' | 'sound'
  const toggles: { k: BoolKey; label: string }[] = [
    { k: 'showKeyboard', label: 'Экранная клавиатура' },
    { k: 'showFinger', label: 'Подсказка пальца' },
    { k: 'sound', label: 'Звук клавиш' },
  ]

  function set<K extends keyof typeof prefs>(k: K, v: (typeof prefs)[K]) {
    prefs[k] = v
    savePrefs()
  }

  function close(returnFocus = true) {
    open = false
    if (returnFocus) gear?.focus()
  }

  function onWindowPointer(e: PointerEvent) {
    if (open && root && !root.contains(e.target as Node)) close(false)
  }
  function onWindowKey(e: KeyboardEvent) {
    if (open && e.key === 'Escape') {
      e.stopImmediatePropagation()
      e.preventDefault()
      close()
    }
  }
</script>

<svelte:window onpointerdown={onWindowPointer} onkeydowncapture={onWindowKey} />

<div class="relative" bind:this={root}>
  <button
    bind:this={gear}
    type="button"
    class="gear"
    class:on={open}
    aria-label="Настройки окна печати"
    aria-expanded={open}
    aria-controls="settings-panel"
    onclick={() => (open = !open)}
  >
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
      />
    </svg>
  </button>

  {#if open}
    <div id="settings-panel" class="panel"
            in:rise={{ y: -6, scale: 0.97, duration: 220 }}
            out:rise={{ y: -4, scale: 0.97, duration: 150 }} role="dialog" aria-label="Настройки окна печати">
      <p class="mb-3 text-ui font-semibold">Окно печати</p>

      <div class="flex flex-col gap-1">
        {#each toggles as t (t.k)}
          <button
            type="button"
            role="switch"
            aria-checked={prefs[t.k]}
            class="row text-meta"
            onclick={() => set(t.k, !prefs[t.k])}
          >
            <span>{t.label}</span>
            <span class="switch" class:checked={prefs[t.k]} aria-hidden="true"><span class="knob"></span></span>
          </button>
        {/each}
      </div>

      <p class="mt-4 mb-2 text-meta text-muted">Размер текста</p>
      <div class="seg" role="radiogroup" aria-label="Размер текста">
        {#each sizes as s (s.v)}
          <button type="button" role="radio" aria-checked={prefs.textSize === s.v} class="text-meta" onclick={() => set('textSize', s.v)}>
            {s.label}
          </button>
        {/each}
      </div>

      <p class="mt-4 mb-2 text-meta text-muted">Курсор</p>
      <div class="seg" role="radiogroup" aria-label="Стиль курсора">
        {#each carets as c (c.v)}
          <button type="button" role="radio" aria-checked={prefs.caret === c.v} class="text-meta" onclick={() => set('caret', c.v)}>
            {c.label}
          </button>
        {/each}
      </div>

      <p class="mt-4 text-meta text-muted">Цвета и оформление — во вкладке «Тема».</p>
    </div>
  {/if}
</div>

<style>
  .gear {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 8px;
    color: var(--color-muted);
    transition: transform 100ms ease;
  }
  .gear:hover,
  .gear.on {
    color: var(--color-ink);
    background: var(--color-sunken);
  }
  .gear:active {
    transform: scale(0.94);
  }
  .gear svg {
    transition: transform 240ms ease;
  }
  .gear.on svg {
    transform: rotate(45deg);
  }

  .panel {
    position: absolute;
    right: 0;
    top: calc(100% + 8px);
    z-index: 20;
    width: 300px;
    padding: 16px;
    border-radius: 14px;
    background: var(--color-surface);
    /* плавающий слой, а не покоящийся элемент — лёгкая тень для отделения от фона */
    box-shadow: 0 8px 28px rgb(0 0 0 / 0.14);
    transform-origin: top right;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 10px;
    margin: 0 -10px;
    border-radius: 8px;
    text-align: left;
    color: var(--color-ink);
    transition: transform 100ms ease;
  }
  .row:hover {
    background: var(--color-bg);
  }
  .row:active {
    transform: scale(0.99);
  }

  .switch {
    position: relative;
    width: 34px;
    height: 20px;
    border-radius: 999px;
    background: var(--color-sunken);
  }
  .switch.checked {
    background: var(--color-accent);
  }
  .knob {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #fff;
    transition: transform 140ms ease;
  }
  .switch.checked .knob {
    transform: translateX(14px);
  }

  .seg {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    gap: 2px;
    padding: 3px;
    border-radius: 10px;
    background: var(--color-bg);
  }
  .seg button {
    padding: 6px 4px;
    border-radius: 7px;
    color: var(--color-muted);
    transition: transform 100ms ease;
  }
  .seg button:hover {
    color: var(--color-ink);
  }
  .seg button:active {
    transform: scale(0.97);
  }
  .seg button[aria-checked='true'] {
    background: var(--color-surface);
    color: var(--color-ink);
    font-weight: 600;
  }
</style>
