<script lang="ts">
  // Единое модальное окно админки: заголовок, содержимое, низ с кнопками.
  // Фокус-ловушка, Esc и клик по подложке закрывают (если не идёт сохранение), фокус возвращается туда, откуда открыли.
  import { onMount, type Snippet } from 'svelte'
  import { fadeOnly, rise } from '../../lib/motion'

  let {
    title,
    subtitle,
    size = 'md',
    busy = false,
    onclose,
    children,
    footer,
  }: {
    title: string
    subtitle?: string
    size?: 'sm' | 'md' | 'lg'
    /** Идёт запрос: окно не закрывается. */
    busy?: boolean
    onclose: () => void
    children: Snippet
    footer?: Snippet
  } = $props()

  const uid = `adm-dlg-${Math.random().toString(36).slice(2, 9)}`
  let panel: HTMLDivElement | undefined = $state()
  let returnTo: HTMLElement | null = null

  const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'

  function focusables(): HTMLElement[] {
    if (!panel) return []
    return [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest('[inert]') && el.getClientRects().length > 0)
  }

  onMount(() => {
    returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    // Сначала — поле с data-autofocus, иначе первое поле ввода, иначе сама панель.
    const auto =
      panel?.querySelector<HTMLElement>('[data-autofocus]') ??
      panel?.querySelector<HTMLElement>('input:not([type="checkbox"]):not([disabled]), textarea:not([disabled]), select:not([disabled])')
    ;(auto ?? panel)?.focus({ preventScroll: true })
    return () => {
      if (returnTo && returnTo.isConnected && returnTo !== document.body) returnTo.focus({ preventScroll: true })
    }
  })

  function close() {
    if (!busy) onclose()
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab') return
    e.stopPropagation()
    const items = focusables()
    if (items.length === 0) {
      e.preventDefault()
      return
    }
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement as HTMLElement | null
    const inside = !!active && items.includes(active)
    if (e.shiftKey && (active === first || !inside)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && (active === last || !inside)) {
      e.preventDefault()
      first.focus()
    }
  }

  let downOnBackdrop = false
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div
  class="backdrop"
  onpointerdown={(e) => (downOnBackdrop = e.target === e.currentTarget)}
  onclick={(e) => {
    if (downOnBackdrop && e.target === e.currentTarget) close()
    downOnBackdrop = false
  }}
  onkeydown={onKeydown}
  transition:fadeOnly|global={{ duration: 180 }}
>
  <div
    bind:this={panel}
    class="dlg {size}"
    role="dialog"
    aria-modal="true"
    aria-labelledby="{uid}-title"
    aria-describedby={subtitle ? `${uid}-sub` : undefined}
    aria-busy={busy}
    tabindex="-1"
    in:rise|global={{ y: 10, scale: 0.98, duration: 240 }}
    out:rise|global={{ y: 6, scale: 0.98, duration: 150 }}
  >
    <div class="head">
      <div class="min-w-0">
        <h2 id="{uid}-title" class="text-num font-bold">{title}</h2>
        {#if subtitle}<p id="{uid}-sub" class="mt-1 text-meta text-muted">{subtitle}</p>{/if}
      </div>
      <button type="button" class="close" aria-label="Закрыть" disabled={busy} onclick={close}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path d="M3 3 11 11 M11 3 3 11" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
        </svg>
      </button>
    </div>
    <div class="body">
      {@render children()}
    </div>
    {#if footer}
      <div class="foot">
        {@render footer()}
      </div>
    {/if}
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    padding: 16px;
    background: rgb(0 0 0 / 0.4);
  }
  .dlg {
    display: flex;
    flex-direction: column;
    width: 100%;
    max-height: calc(100dvh - 32px);
    border-radius: 14px;
    background: var(--color-surface);
    color: var(--color-ink);
    /* плавающий слой поверх затемнения — та же лёгкая тень, что у окна входа */
    box-shadow: 0 8px 28px rgb(0 0 0 / 0.14);
  }
  .dlg:focus {
    outline: none;
  }
  .dlg.sm {
    max-width: 400px;
  }
  .dlg.md {
    max-width: 560px;
  }
  .dlg.lg {
    max-width: 860px;
  }
  .head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 18px 20px 0;
  }
  .head h2 {
    overflow-wrap: anywhere;
  }
  .body {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 14px 20px;
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    padding: 0 20px 18px;
  }
  .close {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    color: var(--color-muted);
    transition: transform var(--dur-press) var(--ease-out);
  }
  .close:hover {
    color: var(--color-ink);
    background: var(--color-sunken);
  }
  .close:active {
    transform: scale(0.94);
  }
  .close:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  @media (max-width: 640px) {
    .backdrop {
      padding: 8px;
    }
    .dlg {
      max-height: calc(100dvh - 16px);
    }
    .head {
      padding: 14px 14px 0;
    }
    .body {
      padding: 12px 14px;
    }
    .foot {
      padding: 0 14px 14px;
    }
  }
</style>
