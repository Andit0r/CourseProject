<script lang="ts">
  import { pageCount, pageLabel } from '../../lib/admin'

  let {
    page,
    total,
    pageSize,
    label,
    onpage,
  }: {
    page: number
    total: number
    pageSize: number
    /** «Пользователей: 42» и т.п. */
    label?: string
    onpage: (p: number) => void
  } = $props()

  const pages = $derived(pageCount(total, pageSize))
</script>

<nav class="pager" aria-label="Страницы">
  {#if label}<span class="text-meta text-muted">{label}</span>{/if}
  <div class="ml-auto flex items-center gap-1">
    <button type="button" class="a-btn ghost" disabled={page <= 1} onclick={() => onpage(page - 1)}>
      <span aria-hidden="true">‹</span> Предыдущая
    </button>
    <span class="cur tnum text-meta" aria-live="polite">{pageLabel(page, total, pageSize)}</span>
    <button type="button" class="a-btn ghost" disabled={page >= pages} onclick={() => onpage(page + 1)}>
      Следующая <span aria-hidden="true">›</span>
    </button>
  </div>
</nav>

<style>
  .pager {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
    padding: 8px 6px 2px;
  }
  .cur {
    padding: 0 6px;
    color: var(--color-ink);
    white-space: nowrap;
  }
  @media (max-width: 640px) {
    .pager :global(.a-btn.ghost) {
      padding-left: 8px;
      padding-right: 8px;
    }
  }
</style>
