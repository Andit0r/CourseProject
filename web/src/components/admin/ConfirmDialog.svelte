<script lang="ts">
  // Подтверждение действия. onconfirm бросает ошибку — её текст показывается в окне, окно остаётся открытым.
  import { adminErrorText } from '../../lib/admin'
  import { rise } from '../../lib/motion'
  import AdminDialog from './AdminDialog.svelte'

  let {
    title,
    text,
    confirmLabel,
    busyLabel = 'Подождите…',
    danger = false,
    conflictText,
    onconfirm,
    onclose,
  }: {
    title: string
    text?: string
    confirmLabel: string
    busyLabel?: string
    danger?: boolean
    /** Сообщение на 409 без русского текста от сервера. */
    conflictText?: string
    onconfirm: () => Promise<void>
    onclose: () => void
  } = $props()

  let busy = $state(false)
  let error = $state<string | null>(null)

  async function confirm() {
    if (busy) return
    busy = true
    error = null
    try {
      await onconfirm()
      busy = false
      onclose()
    } catch (e) {
      busy = false
      error = adminErrorText(e, conflictText)
    }
  }
</script>

<AdminDialog {title} size="sm" {busy} {onclose}>
  {#if text}<p class="text-ui text-muted">{text}</p>{/if}
  {#if error}
    <p class="a-msg-error mt-3" role="alert" in:rise={{ y: -4, duration: 200 }}>{error}</p>
  {/if}
  {#snippet footer()}
    <!-- У опасных действий фокус — на «Отмене», чтобы случайный Enter ничего не удалил. -->
    <button type="button" class="a-btn ghost" disabled={busy} data-autofocus={danger || undefined} onclick={onclose}>Отмена</button>
    <button
      type="button"
      class="a-btn {danger ? 'danger' : 'primary'}"
      class:busy
      aria-disabled={busy}
      data-autofocus={danger ? undefined : true}
      onclick={confirm}>{busy ? busyLabel : confirmLabel}</button
    >
  {/snippet}
</AdminDialog>
