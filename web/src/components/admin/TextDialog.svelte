<script lang="ts">
  // Добавление и правка текста. Удаление — с подтверждением прямо в окне.
  import { adminApi, type AdminCategory, type AdminText, type TextKind } from '../../lib/adminApi'
  import { KINDS, KIND_LABEL, LANGUAGE_LABEL, TEXT_LIMITS, adminErrorText, charsCount, kindOfCategory, normalizeContent, validateText } from '../../lib/admin'
  import { rise } from '../../lib/motion'
  import AdminDialog from './AdminDialog.svelte'

  let {
    text = null,
    categories,
    defaultCategoryId = '',
    guard,
    onsaved,
    onclose,
  }: {
    /** null — новый текст. */
    text?: AdminText | null
    categories: AdminCategory[]
    defaultCategoryId?: string
    guard: (e: unknown) => boolean
    onsaved: () => void
    onclose: () => void
  } = $props()

  // Начальные значения — снимок пропсов на момент открытия окна.
  const initial = (() => ({
    categoryId: text ? String(text.categoryId) : defaultCategoryId || (categories[0] ? String(categories[0].id) : ''),
    content: text?.content ?? '',
    source: text?.source ?? '',
    isPublished: text ? text.isPublished : true,
  }))()

  let categoryId = $state(initial.categoryId)
  let content = $state(initial.content)
  let source = $state(initial.source)
  let isPublished = $state(initial.isPublished)

  let submitted = $state(false)
  let busy = $state<'save' | 'delete' | null>(null)
  let serverError = $state<string | null>(null)
  let confirmDelete = $state(false)

  const kind = $derived<TextKind | null>(kindOfCategory(categories, categoryId))
  const normalized = $derived(kind ? normalizeContent(kind, content) : content.trim())
  const contentError = $derived(!kind ? null : validateText(kind, content))
  const categoryError = $derived(categoryId === '' ? 'Выберите категорию.' : null)
  const groups = $derived(KINDS.map((k) => ({ kind: k, items: categories.filter((c) => c.kind === k) })).filter((g) => g.items.length > 0))

  async function save(e: SubmitEvent) {
    e.preventDefault()
    if (busy) return
    submitted = true
    serverError = null
    if (categoryError || contentError) {
      ;(e.currentTarget as HTMLFormElement).querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      return
    }
    const cat = categories.find((c) => String(c.id) === categoryId)
    if (!cat) {
      serverError = 'Категория не найдена — обновите страницу.'
      return
    }
    busy = 'save'
    try {
      const body = {
        categoryId: cat.id,
        content: normalized,
        source: kind === 'quotes' && source.trim() ? source.trim() : null,
        isPublished,
      }
      if (text) await adminApi.updateText(text.id, body)
      else await adminApi.createText(body)
      busy = null
      onsaved()
      onclose()
    } catch (err) {
      busy = null
      if (!guard(err)) serverError = adminErrorText(err)
    }
  }

  async function remove() {
    if (!text || busy) return
    busy = 'delete'
    serverError = null
    try {
      await adminApi.deleteText(text.id)
      busy = null
      onsaved()
      onclose()
    } catch (err) {
      busy = null
      confirmDelete = false
      if (!guard(err)) serverError = adminErrorText(err)
    }
  }

  const limits = $derived(kind ? TEXT_LIMITS[kind] : null)
</script>

<AdminDialog title={text ? 'Правка текста' : 'Новый текст'} size="md" busy={!!busy} {onclose}>
  <form id="text-form" class="form" novalidate onsubmit={save}>
    {#if serverError}
      <p class="a-msg-error" role="alert" in:rise={{ y: -4, duration: 200 }}>{serverError}</p>
    {/if}

    <div>
      <label class="a-label" for="text-cat">Категория</label>
      <span class="a-select">
        <select
          id="text-cat"
          class="a-field"
          bind:value={categoryId}
          aria-invalid={submitted && categoryError ? 'true' : undefined}
          aria-describedby={submitted && categoryError ? 'text-cat-err' : undefined}
        >
          {#if categoryId === ''}<option value="" disabled>Выберите категорию</option>{/if}
          {#each groups as g (g.kind)}
            <optgroup label={KIND_LABEL[g.kind]}>
              {#each g.items as c (c.id)}
                <option value={String(c.id)}>{c.name} · {LANGUAGE_LABEL[c.language] ?? c.language}</option>
              {/each}
            </optgroup>
          {/each}
        </select>
      </span>
      {#if submitted && categoryError}<p id="text-cat-err" class="err text-meta">{categoryError}</p>{/if}
    </div>

    <div>
      <div class="row-label">
        <label class="a-label" for="text-content">{kind === 'words' ? 'Слово' : kind === 'code' ? 'Код' : 'Текст'}</label>
        <span class="text-meta text-muted tnum" aria-live="polite">
          {charsCount(normalized.length)}{#if limits} · нужно {limits.min}–{limits.max}{/if}
        </span>
      </div>
      <textarea
        id="text-content"
        class="a-field"
        class:mono={kind === 'code'}
        rows={kind === 'words' ? 2 : kind === 'code' ? 9 : 5}
        spellcheck={kind !== 'code'}
        autocapitalize="off"
        bind:value={content}
        aria-invalid={submitted && contentError ? 'true' : undefined}
        aria-describedby={submitted && contentError ? 'text-content-err' : undefined}
      ></textarea>
      {#if submitted && contentError}<p id="text-content-err" class="err text-meta">{contentError}</p>{/if}
    </div>

    {#if kind === 'quotes'}
      <div>
        <label class="a-label" for="text-source">Источник <span class="font-normal text-muted">(необязательно)</span></label>
        <input id="text-source" class="a-field" type="text" maxlength="200" bind:value={source} placeholder="Автор, произведение" />
      </div>
    {/if}

    <label class="a-switch self-start">
      <input type="checkbox" role="switch" bind:checked={isPublished} />
      <span class="track" aria-hidden="true"></span>
      Опубликован
      <span class="text-muted font-normal">— {isPublished ? 'виден в тренировках' : 'черновик, никто не видит'}</span>
    </label>
  </form>

  {#snippet footer()}
    {#if text}
      <div class="mr-auto flex flex-wrap items-center gap-2">
        {#if confirmDelete}
          <span class="text-meta" in:rise={{ x: -6, y: 0, duration: 180 }}>Удалить текст насовсем?</span>
          <button type="button" class="a-btn danger" class:busy={busy === 'delete'} disabled={!!busy} onclick={remove}
            >{busy === 'delete' ? 'Удаляем…' : 'Да, удалить'}</button
          >
          <button type="button" class="a-btn ghost" disabled={!!busy} onclick={() => (confirmDelete = false)}>Нет</button>
        {:else}
          <button type="button" class="a-btn danger" disabled={!!busy} onclick={() => (confirmDelete = true)}>Удалить</button>
        {/if}
      </div>
    {/if}
    <button type="button" class="a-btn ghost" disabled={!!busy} onclick={onclose}>Отмена</button>
    <button type="submit" form="text-form" class="a-btn primary" class:busy={busy === 'save'} disabled={!!busy}
      >{busy === 'save' ? 'Сохраняем…' : 'Сохранить'}</button
    >
  {/snippet}
</AdminDialog>

<style>
  .form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .row-label {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }
  .err {
    margin-top: 4px;
    color: var(--color-error);
  }
</style>
