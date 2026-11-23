<script module lang="ts">
  export interface MenuItem {
    label: string
    onselect: () => void
    disabled?: boolean
    /** Почему недоступно (подсказка). */
    hint?: string
    danger?: boolean
  }
</script>

<script lang="ts">
  // Меню действий строки таблицы: стрелки вверх/вниз, Home/End, Esc, клик мимо закрывает.
  import { tick } from 'svelte'
  import { rise } from '../../lib/motion'

  let { label = 'Действия', subject, items }: { label?: string; subject: string; items: MenuItem[] } = $props()

  let open = $state(false)
  let root: HTMLDivElement | undefined = $state()
  let button: HTMLButtonElement | undefined = $state()
  let menu: HTMLDivElement | undefined = $state()

  function enabledItems(): HTMLElement[] {
    return menu ? [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')] : []
  }

  async function show(focusLast = false) {
    open = true
    await tick()
    const list = enabledItems()
    ;(focusLast ? list[list.length - 1] : list[0])?.focus()
  }

  function hide(returnFocus = true) {
    open = false
    if (returnFocus) button?.focus()
  }

  function onButtonKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      void show(e.key === 'ArrowUp')
    }
  }

  function onMenuKey(e: KeyboardEvent) {
    const list = enabledItems()
    const i = list.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      hide()
    } else if (e.key === 'Tab') {
      hide(false)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (list.length === 0) return
      const n = e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length
      list[n].focus()
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      list[e.key === 'Home' ? 0 : list.length - 1]?.focus()
    }
  }

  function pick(item: MenuItem) {
    if (item.disabled) return
    hide()
    item.onselect()
  }

  function onWindowPointer(e: PointerEvent) {
    if (open && root && !root.contains(e.target as Node)) hide(false)
  }
</script>

<svelte:window onpointerdown={onWindowPointer} />

<div class="rm" bind:this={root}>
  <button
    bind:this={button}
    type="button"
    class="a-btn ghost trigger"
    class:on={open}
    aria-haspopup="menu"
    aria-expanded={open}
    aria-label="{label}: {subject}"
    onclick={() => (open ? hide(false) : void show())}
    onkeydown={onButtonKey}
  >
    <span class="lbl">{label}</span>
    <svg class="chev" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </button>
  {#if open}
    <!-- svelte-ignore a11y_interactive_supports_focus -->
    <div
      bind:this={menu}
      class="menu"
      role="menu"
      aria-label="{label}: {subject}"
      onkeydown={onMenuKey}
      in:rise={{ y: -4, scale: 0.97, duration: 180 }}
      out:rise={{ y: -4, scale: 0.97, duration: 120 }}
    >
      {#each items as it (it.label)}
        <button
          type="button"
          role="menuitem"
          class="item text-meta"
          class:danger={it.danger}
          aria-disabled={it.disabled ? 'true' : undefined}
          title={it.disabled ? it.hint : undefined}
          tabindex="-1"
          onclick={() => pick(it)}
        >
          {it.label}
          {#if it.disabled && it.hint}<span class="hint">{it.hint}</span>{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .rm {
    position: relative;
    display: inline-block;
  }
  .a-btn.trigger.on {
    background: var(--color-sunken);
    color: var(--color-ink);
  }
  .chev {
    transition: transform var(--dur-fast) var(--ease-out);
  }
  .trigger.on .chev {
    transform: rotate(180deg);
  }
  .menu {
    position: absolute;
    right: 0;
    top: calc(100% + 4px);
    z-index: 20;
    display: flex;
    flex-direction: column;
    min-width: 200px;
    width: max-content;
    max-width: 260px;
    padding: 6px;
    border-radius: 12px;
    background: var(--color-surface);
    /* плавающий слой — лёгкая тень, как у меню пользователя */
    box-shadow: 0 8px 28px rgb(0 0 0 / 0.14);
    transform-origin: top right;
    text-align: left;
  }
  .item {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    width: 100%;
    padding: 7px 10px;
    border-radius: 8px;
    color: var(--color-ink);
    font-weight: 500;
    white-space: nowrap;
    transition: transform var(--dur-press) var(--ease-out);
  }
  .item:hover,
  .item:focus-visible {
    background: var(--color-bg);
    outline: none;
  }
  .item:active {
    transform: scale(0.98);
  }
  .item.danger {
    color: var(--color-error);
  }
  .item[aria-disabled='true'] {
    color: var(--color-faint);
    cursor: not-allowed;
  }
  .item[aria-disabled='true']:hover {
    background: transparent;
  }
  .item[aria-disabled='true']:active {
    transform: none;
  }
  .hint {
    font-weight: 400;
    white-space: normal;
  }
  @media (max-width: 640px) {
    .lbl {
      display: none;
    }
    .a-btn.trigger {
      padding: 7px 8px;
    }
  }
</style>
