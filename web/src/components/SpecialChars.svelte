<script lang="ts">
  // Режим «Код»: какие спецсимволы встречаются в сниппете; ближайший нужный подсвечен.
  let { chars, next }: { chars: string[]; next: string | null } = $props()

  const MAX = 22
  const shown = $derived(chars.slice(0, MAX))
</script>

<div class="strip text-meta" aria-label="Спецсимволы в задании">
  <span class="text-muted">Спецсимволы в задании</span>
  {#if shown.length === 0}
    <span class="text-faint">нет</span>
  {:else}
    <span class="list">
      {#each shown as ch (ch)}
        <span class="sym" class:now={ch === next}>{ch}</span>
      {/each}
      {#if chars.length > MAX}<span class="text-muted">…</span>{/if}
    </span>
  {/if}
</div>

<style>
  .strip {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    min-height: 26px;
  }
  .list {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .sym {
    display: inline-grid;
    place-items: center;
    min-width: 24px;
    height: 24px;
    padding: 0 6px;
    border-radius: 6px;
    background: var(--color-surface);
    color: var(--color-ink);
    font-family: ui-monospace, 'Cascadia Mono', Consolas, 'SF Mono', Menlo, monospace;
    font-weight: 600;
    transition:
      transform var(--dur-fast) var(--ease-out),
      opacity var(--dur-fast) var(--ease-out);
  }
  .sym.now {
    background: var(--color-accent-soft);
    color: var(--color-accent);
    transform: translateY(-2px);
  }
  .text-faint {
    color: var(--color-faint);
  }
</style>
