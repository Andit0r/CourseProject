<script lang="ts">
  import { prefs } from '../lib/settings.svelte'
  import { appearance, setSoundKind, setVolume } from '../lib/theme.svelte'
  import { SOUND_KINDS, type SoundKind } from '../lib/themeSettings'
  import { radioKeydown } from '../lib/themeRadio'
  import { playKey } from '../lib/sound'

  const ids = SOUND_KINDS.map((s) => s.id)
  const volumePct = $derived(Math.round(appearance.sound.volume * 100))

  let timers: ReturnType<typeof setTimeout>[] = []

  /** Несколько нажатий с живым ритмом, как при наборе. */
  function listen() {
    timers.forEach(clearTimeout)
    timers = [0, 140, 250, 400, 520].map((at) =>
      setTimeout(() => playKey(appearance.sound.kind, appearance.sound.volume), at),
    )
  }
  function listenError() {
    playKey(appearance.sound.kind, appearance.sound.volume, true)
  }
  function choose(kind: SoundKind) {
    setSoundKind(kind)
    playKey(kind, appearance.sound.volume)
  }

  $effect(() => () => timers.forEach(clearTimeout))
</script>

<h2 id="sound-title" class="text-ui font-semibold">Звук клавиш</h2>
<p class="mt-1.5 text-meta text-muted">
  {#if prefs.sound}
    Звук в окне печати включён.
  {:else}
    Сейчас звук выключен — включите его в настройках окна печати (шестерёнка над текстом).
  {/if}
</p>

<div
  class="kinds"
  role="radiogroup"
  aria-labelledby="sound-title"
  tabindex="-1"
  onkeydown={(e) => radioKeydown(e, ids, appearance.sound.kind, choose)}
>
  {#each SOUND_KINDS as s (s.id)}
    {@const on = appearance.sound.kind === s.id}
    <button type="button" role="radio" aria-checked={on} tabindex={on ? 0 : -1} class="kind" class:on onclick={() => choose(s.id)}>
      <span class="dot" aria-hidden="true"></span>
      <span class="flex min-w-0 flex-col">
        <span class="text-meta font-semibold">{s.name}</span>
        <span class="text-meta text-muted">{s.note}</span>
      </span>
    </button>
  {/each}
</div>

<div class="vol">
  <div class="flex items-baseline justify-between">
    <label for="volume" class="text-meta font-medium">Громкость</label>
    <span class="text-meta tnum text-muted">{volumePct === 0 ? 'без звука' : `${volumePct} %`}</span>
  </div>
  <input
    id="volume"
    type="range"
    min="0"
    max="100"
    step="5"
    value={volumePct}
    style:--fill="{volumePct}%"
    aria-valuetext={volumePct === 0 ? 'без звука' : `${volumePct} процентов`}
    oninput={(e) => setVolume(Number(e.currentTarget.value) / 100)}
    onchange={() => playKey(appearance.sound.kind, appearance.sound.volume)}
  />
</div>

<div class="actions">
  <button type="button" class="btn primary-btn text-meta font-semibold" onclick={listen} disabled={volumePct === 0}>
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l11-7z" fill="currentColor" /></svg>
    Послушать
  </button>
  <button type="button" class="btn ghost-btn text-meta font-medium" onclick={listenError} disabled={volumePct === 0}>Звук ошибки</button>
</div>

<style>
  .kinds {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 12px;
  }
  .kinds:focus {
    outline: none;
  }
  .kind {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 12px;
    border: 2px solid transparent;
    background: var(--color-surface);
    text-align: left;
    color: var(--color-ink);
    transition: transform var(--dur-press) var(--ease-out);
  }
  .kind:hover {
    border-color: var(--color-sunken);
  }
  .kind:active {
    transform: scale(0.98);
  }
  .kind.on {
    border-color: var(--color-accent);
  }
  .dot {
    position: relative;
    flex: 0 0 auto;
    width: 16px;
    height: 16px;
    margin-top: 1px;
    border-radius: 50%;
    background: var(--color-sunken);
  }
  .dot::after {
    content: '';
    position: absolute;
    inset: 4px;
    border-radius: 50%;
    background: var(--color-accent);
    opacity: 0;
    transform: scale(0.4);
    transition:
      opacity var(--dur-fast) var(--ease-out),
      transform var(--dur) var(--ease-out);
  }
  .kind.on .dot::after {
    opacity: 1;
    transform: none;
  }

  .vol {
    margin-top: 18px;
  }
  input[type='range'] {
    display: block;
    width: 100%;
    height: 20px;
    margin-top: 6px;
    background: transparent;
    appearance: none;
    -webkit-appearance: none;
    cursor: pointer;
  }
  input[type='range']::-webkit-slider-runnable-track {
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(to right, var(--color-accent) var(--fill), var(--color-sunken) var(--fill));
  }
  input[type='range']::-moz-range-track {
    height: 6px;
    border-radius: 3px;
    background: var(--color-sunken);
  }
  input[type='range']::-moz-range-progress {
    height: 6px;
    border-radius: 3px;
    background: var(--color-accent);
  }
  input[type='range']::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 18px;
    height: 18px;
    margin-top: -6px;
    border-radius: 50%;
    border: 3px solid var(--color-accent);
    background: var(--color-surface);
    transition: transform var(--dur-press) var(--ease-out);
  }
  input[type='range']::-moz-range-thumb {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    border: 3px solid var(--color-accent);
    background: var(--color-surface);
  }
  input[type='range']:active::-webkit-slider-thumb {
    transform: scale(1.12);
  }
  input[type='range']:focus-visible {
    outline-offset: 4px;
  }

  .actions {
    display: flex;
    gap: 8px;
    margin-top: 18px;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 8px;
    transition:
      transform var(--dur-press) var(--ease-out),
      opacity 120ms ease;
  }
  .btn:active:not(:disabled) {
    transform: scale(0.97);
  }
  .btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .primary-btn {
    background: var(--color-accent);
    color: var(--color-on-accent);
  }
  .primary-btn:hover:not(:disabled) {
    background: var(--color-accent-hover);
  }
  .ghost-btn {
    background: var(--color-sunken);
    color: var(--color-ink);
  }
  .ghost-btn:hover:not(:disabled) {
    background: color-mix(in oklab, var(--color-sunken), var(--color-ink) 8%);
  }
</style>
