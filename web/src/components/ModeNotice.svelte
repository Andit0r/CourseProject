<script lang="ts">
  // Спокойное состояние вместо текста: «войдите», «мало данных», «загружаем», «не удалось загрузить».
  import { rise } from '../lib/motion'

  let {
    title,
    text,
    action,
    onaction,
    busy = false,
    haspopup = false,
  }: {
    title: string
    text?: string
    action?: string
    onaction?: () => void
    /** Идёт загрузка: вместо кнопки — тихая строка. */
    busy?: boolean
    /** Кнопка открывает диалог (окно входа). */
    haspopup?: boolean
  } = $props()
</script>

<div class="notice" role="status" in:rise={{ y: 6, duration: 240 }}>
  <p class="text-num font-bold">{title}</p>
  {#if text}<p class="mt-2 text-ui text-muted">{text}</p>{/if}
  {#if busy}
    <span class="dots mt-5" aria-hidden="true"><span></span><span></span><span></span></span>
  {:else if action}
    <button type="button" class="btn mt-5 text-ui font-semibold" aria-haspopup={haspopup ? 'dialog' : undefined} onclick={() => onaction?.()}
      >{action}</button
    >
  {/if}
</div>

<style>
  .notice {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    max-width: 560px;
    padding: clamp(20px, 4vh, 40px) 0;
  }
  .btn {
    padding: 10px 18px;
    border-radius: 10px;
    background: var(--color-accent);
    color: var(--color-on-accent, #fff);
    transition:
      transform var(--dur-press) ease,
      opacity 120ms ease;
  }
  .btn:hover {
    background: var(--color-accent-hover);
  }
  .btn:active {
    transform: scale(0.97);
  }
  .dots {
    display: inline-flex;
    gap: 6px;
    height: 20px;
    align-items: center;
  }
  .dots span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--color-faint);
    animation: pulse 900ms var(--ease-out) infinite;
  }
  .dots span:nth-child(2) {
    animation-delay: 150ms;
  }
  .dots span:nth-child(3) {
    animation-delay: 300ms;
  }
  @keyframes pulse {
    50% {
      opacity: 0.25;
      transform: translateY(-3px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .dots span {
      animation: none;
    }
  }
</style>
