<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { api, ApiError } from '../lib/api'
  import { logout } from '../lib/auth.svelte'
  import { validatePasswordChange, hasErrors } from '../lib/authForm'
  import { rise, fadeOnly } from '../lib/motion'
  import AuthField from './AuthField.svelte'

  let { onclose }: { onclose: () => void } = $props()

  let current = $state('')
  let next = $state('')
  let repeat = $state('')
  let submitted = $state(false)
  let loading = $state(false)
  let done = $state(false)
  let serverError = $state<string | null>(null)

  let panel: HTMLDivElement | undefined = $state()
  let firstInput: HTMLInputElement | undefined = $state()
  let doneButton: HTMLButtonElement | undefined = $state()

  const errors = $derived(submitted ? validatePasswordChange({ current, next, repeat }) : {})

  let returnTo: HTMLElement | null = null

  onMount(() => {
    returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    firstInput?.focus()
    return () => {
      if (returnTo && returnTo.isConnected && returnTo !== document.body) returnTo.focus({ preventScroll: true })
    }
  })

  function close() {
    if (loading) return
    onclose()
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (loading) return
    submitted = true
    serverError = null
    const errs = validatePasswordChange({ current, next, repeat })
    if (hasErrors(errs)) {
      await tick()
      ;(e.currentTarget as HTMLFormElement | null)?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
      return
    }
    loading = true
    try {
      await api.changePassword(current, next)
      current = next = repeat = ''
      done = true
      loading = false
      await tick()
      doneButton?.focus()
    } catch (err) {
      loading = false
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        logout()
        return
      }
      serverError = err instanceof ApiError ? err.message : 'Что-то пошло не так. Попробуйте ещё раз.'
    }
  }

  // Фокус-ловушка и Esc.
  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab' || !panel) return
    e.stopPropagation()
    const items = [...panel.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])')].filter(
      (el) => el.getClientRects().length > 0,
    )
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || !items.includes(active as HTMLElement))) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && (active === last || !items.includes(active as HTMLElement))) {
      e.preventDefault()
      first.focus()
    }
  }

  let downOnBackdrop = false
  function onBackdropDown(e: PointerEvent) {
    downOnBackdrop = e.target === e.currentTarget
  }
  function onBackdropClick(e: MouseEvent) {
    if (downOnBackdrop && e.target === e.currentTarget) close()
    downOnBackdrop = false
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div
  class="backdrop"
  onpointerdown={onBackdropDown}
  onclick={onBackdropClick}
  onkeydown={onKeydown}
  transition:fadeOnly|global={{ duration: 200 }}
>
  <div
    bind:this={panel}
    class="panel"
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    aria-labelledby="pw-title"
    in:rise|global={{ y: 10, scale: 0.98, duration: 260 }}
    out:rise|global={{ y: 6, scale: 0.98, duration: 160 }}
  >
    <div class="flex items-center justify-between gap-4">
      <h2 id="pw-title" class="text-ui font-semibold">Смена пароля</h2>
      <button type="button" class="close" aria-label="Закрыть" onclick={close}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path d="M3 3 11 11 M11 3 3 11" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
        </svg>
      </button>
    </div>

    {#if done}
      <div class="done" in:rise={{ y: 6, duration: 220 }}>
        <p class="text-ui" role="status">Пароль изменён. Вы остаётесь в аккаунте.</p>
        <button bind:this={doneButton} type="button" class="submit text-ui font-semibold" onclick={onclose}>Готово</button>
      </div>
    {:else}
      <form class="form" novalidate onsubmit={submit} aria-busy={loading}>
        <div class="lead text-meta">
          {#if serverError}
            <p class="server-error" role="alert" in:rise={{ y: -4, duration: 200 }}>{serverError}</p>
          {:else}
            <p class="text-muted" in:fadeOnly={{ duration: 180 }}>Введите текущий пароль и придумайте новый.</p>
          {/if}
        </div>
        <AuthField
          id="pw-current"
          label="Текущий пароль"
          type="password"
          autocomplete="current-password"
          bind:value={current}
          bind:input={firstInput}
          error={errors.current}
          readonly={loading}
        />
        <AuthField
          id="pw-next"
          label="Новый пароль"
          type="password"
          autocomplete="new-password"
          bind:value={next}
          error={errors.next}
          hint={submitted ? undefined : 'Не короче 8 символов.'}
          readonly={loading}
        />
        <AuthField
          id="pw-repeat"
          label="Повторите новый пароль"
          type="password"
          autocomplete="new-password"
          bind:value={repeat}
          error={errors.repeat}
          readonly={loading}
        />
        <button type="submit" class="submit text-ui font-semibold" class:busy={loading} disabled={loading} aria-live="polite">
          <span class="label" aria-hidden={loading}>Сменить пароль</span>
          <span class="label alt" aria-hidden={!loading}>Меняем…</span>
        </button>
      </form>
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
    overflow-y: auto;
    background: rgb(0 0 0 / 0.4);
  }
  .panel {
    width: 100%;
    max-width: 380px;
    max-height: calc(100dvh - 32px);
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 20px;
    border-radius: 14px;
    background: var(--color-surface);
    box-shadow: 0 8px 28px rgb(0 0 0 / 0.14);
  }
  .panel:focus {
    outline: none;
  }
  .close {
    display: grid;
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
  .form,
  .done {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 14px;
  }
  .lead {
    display: grid;
    min-height: 2lh;
    margin-bottom: 4px;
  }
  .lead > p {
    grid-area: 1 / 1;
  }
  .server-error {
    align-self: start;
    padding: 6px 10px;
    border-radius: 8px;
    background: color-mix(in srgb, var(--color-error) 10%, var(--color-surface));
    color: var(--color-error);
  }
  .submit {
    display: grid;
    margin-top: 4px;
    padding: 11px 18px;
    border-radius: 10px;
    background: var(--color-accent);
    color: #fff;
    transition: transform var(--dur-press) var(--ease-out);
  }
  .submit:hover {
    background: var(--color-accent-hover);
  }
  .submit:active {
    transform: scale(0.98);
  }
  .submit.busy {
    cursor: progress;
  }
  .label {
    grid-area: 1 / 1;
    transition:
      opacity var(--dur-fast) var(--ease-out),
      transform var(--dur-fast) var(--ease-out);
  }
  .label.alt {
    opacity: 0;
    transform: translateY(4px);
  }
  .busy .label {
    opacity: 0;
    transform: translateY(-4px);
  }
  .busy .label.alt {
    opacity: 0.85;
    transform: none;
  }
</style>
