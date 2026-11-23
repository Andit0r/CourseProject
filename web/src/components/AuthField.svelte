<script lang="ts">
  import { rise, fadeOnly } from '../lib/motion'
  import type { FullAutoFill } from 'svelte/elements'

  let {
    id,
    label,
    type = 'text',
    autocomplete,
    value = $bindable(''),
    input = $bindable(),
    error,
    hint,
    readonly = false,
    inputmode,
  }: {
    id: string
    label: string
    type?: 'text' | 'password' | 'email'
    autocomplete: FullAutoFill
    value?: string
    input?: HTMLInputElement
    error?: string
    hint?: string
    readonly?: boolean
    inputmode?: 'email' | 'text'
  } = $props()

  const msgId = $derived(error ? `${id}-err` : hint ? `${id}-hint` : undefined)
</script>

<div class="flex flex-col gap-1.5">
  <label for={id} class="text-meta font-medium">{label}</label>
  <input
    bind:this={input}
    bind:value
    {id}
    name={id}
    class="field text-ui"
    {type}
    {autocomplete}
    {inputmode}
    autocapitalize="off"
    spellcheck="false"
    {readonly}
    aria-invalid={error ? 'true' : undefined}
    aria-describedby={msgId}
  />
  <!-- Строка под полем занимает место всегда: подсказка и ошибка сменяют друг друга без скачка раскладки. -->
  <div class="msg text-meta">
    {#if error}
      <p id="{id}-err" class="text-error" in:rise={{ y: -3, duration: 180 }}>{error}</p>
    {:else if hint}
      <p id="{id}-hint" class="text-muted" in:fadeOnly={{ duration: 180 }}>{hint}</p>
    {/if}
  </div>
</div>

<style>
  .msg {
    min-height: 1lh;
  }
  .field {
    width: 100%;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--color-bg);
    color: var(--color-ink);
    outline: 2px solid transparent;
    outline-offset: -2px;
  }
  .field:hover {
    background: var(--color-sunken);
  }
  .field:focus,
  .field:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: -2px;
    border-radius: 10px;
    background: var(--color-bg);
  }
  .field[aria-invalid='true']:not(:focus) {
    outline-color: var(--color-error);
  }
  .field[readonly] {
    opacity: 0.7;
  }
</style>
