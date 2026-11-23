<script lang="ts">
  // «Тексты»: фильтры, таблица, добавление по одному и списком, правка.
  import { adminApi, type AdminCategory, type AdminText, type TextKind, type TextLanguage } from '../../lib/adminApi'
  import { KINDS, KIND_LABEL, LANGUAGE_LABEL, adminErrorText, languagesFor, previewText, textStatusLabel } from '../../lib/admin'
  import { radioKeydown } from '../../lib/themeRadio'
  import ModeNotice from '../ModeNotice.svelte'
  import Pager from './Pager.svelte'
  import TextDialog from './TextDialog.svelte'
  import BulkTextsDialog from './BulkTextsDialog.svelte'

  let { guard, onchanged }: { guard: (e: unknown) => boolean; onchanged: () => void } = $props()

  const PAGE_SIZE = 20
  const KIND_CHIPS: { id: TextKind | ''; label: string }[] = [{ id: '', label: 'Все' }, ...KINDS.map((k) => ({ id: k, label: KIND_LABEL[k] }))]

  // ---- категории (для фильтра и диалогов) ----
  let cats = $state<AdminCategory[]>([])
  let catsState = $state<'loading' | 'ready' | 'error'>('loading')
  let catsAttempt = $state(0)

  $effect(() => {
    void catsAttempt
    const ctrl = new AbortController()
    catsState = 'loading'
    adminApi
      .categories(ctrl.signal)
      .then((r) => {
        if (ctrl.signal.aborted) return
        cats = r
        catsState = 'ready'
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted || guard(e)) return
        catsState = 'error'
      })
    return () => ctrl.abort()
  })

  // ---- фильтры ----
  let kind = $state<TextKind | ''>('')
  let language = $state<TextLanguage | ''>('')
  let categoryId = $state('')
  let statusFilter = $state<'' | 'published' | 'draft'>('')
  let search = $state('')
  let query = $state('')
  let page = $state(1)
  let attempt = $state(0)

  const langOptions = $derived(languagesFor(kind))
  const catOptions = $derived(cats.filter((c) => (!kind || c.kind === kind) && (!language || c.language === language)))

  function setKind(k: TextKind | '') {
    kind = k
    if (language && !languagesFor(k).includes(language)) language = ''
    resetCategoryIfHidden()
    page = 1
  }
  function setLanguage(v: TextLanguage | '') {
    language = v
    resetCategoryIfHidden()
    page = 1
  }
  function resetCategoryIfHidden() {
    if (!categoryId) return
    const c = cats.find((x) => String(x.id) === categoryId)
    if (!c || (kind && c.kind !== kind) || (language && c.language !== language)) categoryId = ''
  }

  $effect(() => {
    const v = search.trim()
    const t = setTimeout(() => {
      if (v !== query) {
        query = v
        page = 1
      }
    }, 300)
    return () => clearTimeout(t)
  })

  // ---- тексты ----
  let items = $state<AdminText[]>([])
  let total = $state(0)
  let status = $state<'loading' | 'ready' | 'error'>('loading')
  let loaded = $state(false)
  let errorText = $state('')

  $effect(() => {
    const filter = { q: query, kind, language, categoryId, status: statusFilter, page, pageSize: PAGE_SIZE }
    void attempt
    const ctrl = new AbortController()
    status = 'loading'
    adminApi
      .texts(filter, ctrl.signal)
      .then((r) => {
        if (ctrl.signal.aborted) return
        if (r.items.length === 0 && filter.page > 1 && r.total > 0) {
          page = filter.page - 1
          return
        }
        items = r.items
        total = r.total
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

  const filtered = $derived(!!(query || kind || language || categoryId || statusFilter))

  function resetFilters() {
    kind = ''
    language = ''
    categoryId = ''
    statusFilter = ''
    search = ''
    query = ''
    page = 1
  }

  // ---- диалоги ----
  let editing = $state<AdminText | 'new' | null>(null)
  let bulkOpen = $state(false)

  function saved() {
    attempt++
    catsAttempt++
    onchanged()
  }
</script>

<div class="filters">
  <div
    class="flex flex-wrap items-center gap-1"
    role="radiogroup"
    aria-label="Вид текста"
    tabindex="-1"
    onkeydown={(e) =>
      radioKeydown(
        e,
        KIND_CHIPS.map((k) => k.id),
        kind,
        setKind,
      )}
  >
    {#each KIND_CHIPS as k (k.id)}
      <button type="button" role="radio" class="a-chip" aria-checked={kind === k.id} tabindex={kind === k.id ? 0 : -1} onclick={() => setKind(k.id)}
        >{k.label}</button
      >
    {/each}
  </div>

  <div class="selects">
    <label class="a-select">
      <span class="sr-only">Язык</span>
      <select class="a-field" value={language} onchange={(e) => setLanguage(e.currentTarget.value as TextLanguage | '')}>
        <option value="">Все языки</option>
        {#each langOptions as l (l)}<option value={l}>{LANGUAGE_LABEL[l]}</option>{/each}
      </select>
    </label>
    <label class="a-select">
      <span class="sr-only">Категория</span>
      <select
        class="a-field"
        bind:value={categoryId}
        onchange={() => (page = 1)}
        disabled={catsState === 'error' && cats.length === 0}
      >
        <option value="">Все категории</option>
        {#each catOptions as c (c.id)}<option value={String(c.id)}>{c.name}</option>{/each}
      </select>
    </label>
    <label class="a-select">
      <span class="sr-only">Статус</span>
      <select class="a-field" bind:value={statusFilter} onchange={() => (page = 1)}>
        <option value="">Любой статус</option>
        <option value="published">Опубликованные</option>
        <option value="draft">Черновики</option>
      </select>
    </label>
    <label class="search">
      <span class="sr-only">Поиск по тексту</span>
      <input class="a-field" type="search" placeholder="Найти текст" autocomplete="off" spellcheck="false" bind:value={search} />
    </label>
  </div>

  <div class="adds">
    <button type="button" class="a-btn primary" aria-haspopup="dialog" disabled={cats.length === 0} onclick={() => (editing = 'new')}
      >Добавить текст</button
    >
    <button type="button" class="a-btn" aria-haspopup="dialog" disabled={cats.length === 0} onclick={() => (bulkOpen = true)}>Добавить списком</button>
  </div>
</div>

{#if catsState === 'ready' && cats.length === 0}
  <p class="note text-meta text-muted">Сначала создайте категорию на вкладке «Категории» — без неё текст некуда добавить.</p>
{:else if catsState === 'error' && cats.length === 0}
  <p class="note text-meta text-error">
    Не удалось загрузить категории. <button type="button" class="a-btn link" onclick={() => catsAttempt++}>Повторить</button>
  </p>
{/if}

<div class="a-panel" aria-busy={status === 'loading'}>
  {#if status === 'error' && !loaded}
    <ModeNotice title="Не удалось загрузить тексты" text={errorText} action="Повторить" onaction={() => attempt++} />
  {:else if !loaded}
    <ModeNotice title="Загружаем тексты" busy />
  {:else if items.length === 0}
    <div class:stale={status === 'loading'}>
      {#if filtered}
        <ModeNotice title="Ничего не нашли" text="Под эти фильтры текстов нет." action="Сбросить фильтры" onaction={resetFilters} />
      {:else}
        <ModeNotice title="Текстов пока нет" text="Добавьте первый текст или сразу список." />
      {/if}
    </div>
  {:else}
    {#if status === 'error'}
      <p class="a-msg-error m-1.5" role="alert">
        {errorText} <button type="button" class="a-btn link" onclick={() => attempt++}>Повторить</button>
      </p>
    {/if}
    <table class="a-table" class:stale={status === 'loading'}>
      <caption class="sr-only">Тексты</caption>
      <thead>
        <tr>
          <th scope="col">Текст</th>
          <th scope="col" class="w-cat hide-sm">Категория</th>
          <th scope="col" class="num w-len hide-sm">Знаков</th>
          <th scope="col" class="w-status">Статус</th>
          <th scope="col" class="act w-act"><span class="sr-only">Действия</span></th>
        </tr>
      </thead>
      <tbody>
        {#each items as t (t.id)}
          <tr>
            <td title={previewText(t.content, 400)}>
              <span class="ell" class:mono={t.kind === 'code'}>{previewText(t.content, 70)}</span>
              <span class="ell only-sm text-muted">{t.categoryName}</span>
            </td>
            <td class="hide-sm">
              <span class="ell">{t.categoryName}</span>
              <span class="ell text-muted">{KIND_LABEL[t.kind] ?? t.kind} · {LANGUAGE_LABEL[t.language] ?? t.language}</span>
            </td>
            <td class="num hide-sm text-muted">{t.length ?? t.content.length}</td>
            <td><span class="a-badge" class:on={t.isPublished}>{textStatusLabel(t.isPublished)}</span></td>
            <td class="act">
              <button type="button" class="a-btn link" aria-haspopup="dialog" aria-label="Править: {previewText(t.content, 40)}" onclick={() => (editing = t)}
                >Править</button
              >
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    <Pager {page} {total} pageSize={PAGE_SIZE} label="Всего: {total}" onpage={(p) => (page = p)} />
  {/if}
</div>

{#if editing}
  <TextDialog
    text={editing === 'new' ? null : editing}
    categories={cats}
    defaultCategoryId={categoryId}
    {guard}
    onsaved={saved}
    onclose={() => (editing = null)}
  />
{/if}
{#if bulkOpen}
  <BulkTextsDialog categories={cats} defaultCategoryId={categoryId} {guard} onsaved={saved} onclose={() => (bulkOpen = false)} />
{/if}

<style>
  .filters {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px 12px;
    margin-bottom: 8px;
  }
  .selects {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 140px)) minmax(120px, 1fr);
    gap: 6px;
  }
  .adds {
    display: flex;
    gap: 6px;
  }
  .note {
    margin: 0 4px 8px;
  }
  .mono {
    font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
  }
  .w-cat {
    width: 180px;
  }
  .w-len {
    width: 76px;
  }
  .w-status {
    width: 120px;
  }
  .w-act {
    width: 92px;
  }

  @media (max-width: 1000px) {
    .filters {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .selects {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
  @media (max-width: 640px) {
    .filters {
      grid-template-columns: minmax(0, 1fr);
    }
    .selects {
      grid-row: auto;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .adds {
      flex-wrap: wrap;
    }
    .w-status {
      width: 110px;
    }
    .w-act {
      width: 76px;
    }
  }
</style>
