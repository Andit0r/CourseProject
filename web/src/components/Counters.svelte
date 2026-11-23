<script lang="ts">
  import { pluralRu } from '../lib/metrics'
  import type { Status } from '../lib/typing.svelte'

  let {
    big,
    bigLabel,
    wpm,
    cpm,
    accuracy,
    errors,
    timer,
    status,
  }: {
    big: string
    bigLabel: string
    wpm: number
    cpm: number
    accuracy: number
    errors: number
    timer: string | null
    status: Status
  } = $props()

  const idle = $derived(status === 'idle')
</script>

<div class="flex items-end gap-8" aria-live="off">
  <div class="tnum text-hero font-bold text-accent" aria-label={bigLabel}>{big}</div>
  <div class="stats flex items-baseline gap-7 pb-[0.35em]" class:idle>
    <div class="stat">
      <span class="tnum text-num font-bold">{Math.round(wpm)}</span>
      <span class="text-meta text-muted" >WPM</span>
    </div>
    <div class="stat">
      <span class="tnum text-num font-bold">{Math.round(cpm)}</span>
      <span class="text-meta text-muted" >зн/мин</span>
    </div>
    <div class="stat">
      <span class="tnum text-num font-bold">{Math.round(accuracy)}%</span>
      <span class="text-meta text-muted" >точность</span>
    </div>
    <div class="stat">
      <span class="tnum text-num font-bold">{errors}</span>
      <span class="text-meta text-muted" >{pluralRu(errors, ['ошибка', 'ошибки', 'ошибок'])}</span>
    </div>
    {#if timer !== null}
      <div class="stat">
        <span class="tnum text-num font-bold">{timer}</span>
        <span class="text-meta text-muted" >время</span>
      </div>
    {/if}
  </div>
</div>

<style>
  .stat {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }
  .stats {
    transition: opacity 160ms ease;
  }
  .stats.idle {
    opacity: 0.45;
  }
</style>
