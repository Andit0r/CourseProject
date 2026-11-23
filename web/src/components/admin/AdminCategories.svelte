<script lang="ts">
  // «Категории»: таблица, добавление, правка, удаление (сервер не даст удалить категорию с текстами — 409).
  import { adminApi, type AdminCategory } from '../../lib/adminApi'
  import { KIND_LABEL, LANGUAGE_LABEL, adminErrorText, textsCount } from '../../lib/admin'
  import ModeNotice from '../ModeNotice.svelte'
  import CategoryDialog from './CategoryDialog.svelte'
  import ConfirmDialog from './ConfirmDialog.svelte'

  let { guard, onchanged }: { guard: (e: unknown) => boolean; onchanged: () => void } = $props()

  let items = $state<AdminCategory[]>([])
  let status = $state<'loading' | 'ready' | 'error'>('loading')
  let loaded = $state(false)
  let errorText = $state('')
  let attempt = $state(0)

  $effect(() => {
    void attempt
    const ctrl = new AbortController()
    status = 'loading'
    adminApi
      .categories(ctrl.signal)
      .then((r) => {
        if (ctrl.signal.aborted) return
        items = r
        loaded = true
        status = 'ready'
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted || guard(e)) return
        errorText = adminErrorText(e)
        status = 'error'
      })
    return () => ctrl.abort()
  })

  let editing = $state<AdminCategory | 'new' | null>(null)
  let deleting = $state<AdminCategory | null>(null)

  function saved() {
    attempt++
    onchanged()
  }

  async function remove() {
    const c = deleting
    if (!c) return
    try {
      await adminApi.deleteCategory(c.id)
      items = items.filter((x) => String(x.id) !== String(c.id))
      saved()
    } catch (e) {
      if (guard(e)) return
      throw e
    }
  }
</script>

<div class="bar">
  <p class="text-meta text-muted">Категория задаёт вид и язык текстов. Удалить можно только пустую.</p>
  <button type="button" class="a-btn primary" aria-haspopup="dialog" onclick={() => (editing = 'new')}>Добавить категорию</button>
</div>

<div class="a-panel" aria-busy={status === 'loading'}>
  {#if status === 'error' && !loaded}
    <ModeNotice title="Не удалось загрузить категории" text={errorText} action="Повторить" onaction={() => attempt++} />
  {:else if !loaded}
    <ModeNotice title="Загружаем категории" busy />
  {:else if items.length === 0}
    <ModeNotice title="Категорий пока нет" text="Создайте первую — в неё можно будет добавлять тексты." />
  {:else}
    {#if status === 'error'}
      <p class="a-msg-error m-1.5" role="alert">
        {errorText} <button type="button" class="a-btn link" onclick={() => attempt++}>Повторить</button>
      </p>
    {/if}
    <table class="a-table" class:stale={status === 'loading'}>
      <caption class="sr-only">Категории</caption>
      <thead>
        <tr>
          <th scope="col">Название</th>
          <th scope="col" class="w-kind hide-sm">Вид</th>
          <th scope="col" class="w-lang hide-sm">Язык</th>
          <th scope="col" class="num w-count">Текстов / опубл.</th>
          <th scope="col" class="act w-act"><span class="sr-only">Действия</span></th>
        </tr>
      </thead>
      <tbody>
        {#each items as c (c.id)}
          <tr>
            <td>
              <span class="ell font-semibold">{c.name}</span>
              <span class="ell only-sm text-muted">{KIND_LABEL[c.kind] ?? c.kind} · {LANGUAGE_LABEL[c.language] ?? c.language}</span>
            </td>
            <td class="hide-sm">{KIND_LABEL[c.kind] ?? c.kind}</td>
            <td class="hide-sm text-muted">{LANGUAGE_LABEL[c.language] ?? c.language}</td>
            <td class="num" title="{textsCount(c.textCount)}, опубликовано {c.publishedCount}">
              <b class="font-semibold">{c.textCount}</b> <span class="text-muted">/ {c.publishedCount}</span>
            </td>
            <td class="act">
              <button type="button" class="a-btn link" aria-haspopup="dialog" aria-label="Править категорию {c.name}" onclick={() => (editing = c)}
                >Править</button
              >
              <button type="button" class="a-btn link del" aria-haspopup="dialog" aria-label="Удалить категорию {c.name}" onclick={() => (deleting = c)}
                >Удалить</button
              >
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</div>

{#if editing}
  <CategoryDialog category={editing === 'new' ? null : editing} {guard} onsaved={saved} onclose={() => (editing = null)} />
{/if}
{#if deleting}
  <ConfirmDialog
    title="Удалить категорию «{deleting.name}»?"
    text={deleting.textCount > 0
      ? `В ней ${textsCount(deleting.textCount)} — сервер не даст удалить непустую категорию.`
      : 'Категория пустая, удаление нельзя отменить.'}
    confirmLabel="Удалить"
    busyLabel="Удаляем…"
    danger
    conflictText="В категории есть тексты — сначала удалите или перенесите их."
    onconfirm={remove}
    onclose={() => (deleting = null)}
  />
{/if}

<style>
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    margin-bottom: 8px;
  }
  .w-kind {
    width: 120px;
  }
  .w-lang {
    width: 140px;
  }
  .w-count {
    width: 150px;
  }
  .w-act {
    width: 168px;
  }
  .a-btn.link.del {
    color: var(--color-error);
  }
  .a-btn.link.del:hover {
    background: var(--color-error-soft);
  }
  @media (max-width: 640px) {
    .w-count {
      width: 84px;
      white-space: normal;
    }
    .w-act {
      width: 84px;
    }
    td.act {
      white-space: normal;
    }
  }
</style>
