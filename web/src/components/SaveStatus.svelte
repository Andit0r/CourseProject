<script lang="ts">
  import type { SaveState } from '../lib/results'
  import { rise, fadeOnly } from '../lib/motion'

  let {
    save = 'none',
    onretry,
    onlogin,
  }: {
    save?: SaveState
    onretry?: () => void
    onlogin?: () => void
  } = $props()
</script>

<p class="save text-meta" role="status" aria-live="polite">
  {#if save === 'saving'}
    <span class="text-muted" in:fadeOnly={{ duration: 180 }}>Сохраняем результат…</span>
  {:else if save === 'saved'}
    <span class="text-muted" in:rise={{ y: 4, duration: 220 }}><span class="ok" aria-hidden="true">✓</span> Результат сохранён</span>
  {:else if save === 'error'}
    <span in:rise={{ y: 4, duration: 220 }}
      ><span class="text-error">Не удалось сохранить,</span>
      <button type="button" class="link text-meta font-medium" onclick={() => onretry?.()}>повторить</button></span
    >
  {:else if save === 'guest'}
    <span in:fadeOnly={{ duration: 220 }}
      ><button type="button" class="link text-meta font-medium" aria-haspopup="dialog" onclick={() => onlogin?.()}>Войдите</button><span
        class="text-muted">, чтобы сохранять результаты</span
      ></span
    >
  {/if}
</p>

<style>
  .ok {
    color: var(--color-accent);
  }
  .link {
    color: var(--color-accent);
    border-radius: 4px;
    text-decoration: underline;
    text-decoration-color: transparent;
    text-underline-offset: 3px;
    transition: transform 100ms ease;
  }
  .link:hover {
    color: var(--color-accent-hover);
    text-decoration-color: currentColor;
  }
  .link:active {
    transform: scale(0.98);
  }
</style>
