<script lang="ts">
  // Массовое добавление: по одному элементу на строку. Негодные строки не отправляются и считаются пропущенными.
  import { adminApi, type AdminCategory, type TextKind } from '../../lib/adminApi'
  import { KINDS, KIND_LABEL, LANGUAGE_LABEL, adminErrorText, bulkLineCount, bulkResultText, itemsCount, kindOfCategory, parseBulk } from '../../lib/admin'
  import { rise } from '../../lib/motion'
  import AdminDialog from './AdminDialog.svelte'

  let {
    categories,
    defaultCategoryId = '',
    guard,
    onsaved,
    onclose,
  }: {
    categories: AdminCategory[]
    defaultCategoryId?: string
    guard: (e: unknown) => boolean
    onsaved: () => void
    onclose: () => void
  } = $props()

  let categoryId = $state((() => defaultCategoryId || (categories[0] ? String(categories[0].id) : ''))())
  let raw = $state('')
  let isPublished = $state(true)
  let busy = $state(false)
  let serverError = $state<string | null>(null)
  let result = $state<string | null>(null)
  let tried = $state(false)

  const kind = $derived<TextKind | null>(kindOfCategory(categories, categoryId))
  const lines = $derived(bulkLineCount(raw))
  const parsed = $derived(kind ? parseBulk(raw, kind) : { items: [], invalid: [], duplicates: 0 })
  const groups = $derived(KINDS.map((k) => ({ kind: k, items: categories.filter((c) => c.kind === k) })).filter((g) => g.items.length > 0))
  const placeholder = $derived(
    kind === 'words'
      ? 'клавиатура\nскорость\nточность'
      : kind === 'code'
        ? 'const total = items.reduce((a, b) => a + b, 0);\nSELECT name FROM users WHERE id = 1;'
        : 'Первая цитата, не короче двадцати знаков | Автор\nВторая цитата без источника, тоже длинная',
  )

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (busy) return
    tried = true
    serverError = null
    result = null
    const cat = categories.find((c) => String(c.id) === categoryId)
    if (!cat || parsed.items.length === 0) return
    busy = true
    const skippedHere = parsed.invalid.length + parsed.duplicates
    try {
      const r = await adminApi.bulkTexts({ categoryId: cat.id, isPublished, items: parsed.items })
      busy = false
      result = bulkResultText(Number(r?.created) || 0, (Number(r?.skipped) || 0) + skippedHere)
      raw = ''
      tried = false
      onsaved()
    } catch (err) {
      busy = false
      if (!guard(err)) serverError = adminErrorText(err)
    }
  }
</script>

<AdminDialog title="Добавить списком" subtitle="По одному элементу на строку. Пустые строки не считаются." size="md" {busy} {onclose}>
  <form id="bulk-form" class="form" novalidate onsubmit={submit}>
    {#if serverError}
      <p class="a-msg-error" role="alert" in:rise={{ y: -4, duration: 200 }}>{serverError}</p>
    {/if}
    {#if result}
      <p class="a-msg-ok" role="status" in:rise={{ y: -4, duration: 200 }}>{result}</p>
    {/if}

    <div class="two">
      <div class="min-w-0">
        <label class="a-label" for="bulk-cat">Категория</label>
        <span class="a-select">
          <select id="bulk-cat" class="a-field" bind:value={categoryId}>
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
      </div>
      <label class="a-switch self-end pb-1.5">
        <input type="checkbox" role="switch" bind:checked={isPublished} />
        <span class="track" aria-hidden="true"></span>
        Опубликовать сразу
      </label>
    </div>

    <div>
      <div class="row-label">
        <label class="a-label" for="bulk-raw">{kind === 'words' ? 'Слова' : kind === 'code' ? 'Строки кода' : 'Цитаты'}</label>
        <span class="text-meta tnum" aria-live="polite">{itemsCount(lines)}</span>
      </div>
      <textarea
        id="bulk-raw"
        class="a-field"
        class:mono={kind === 'code'}
        rows="10"
        spellcheck="false"
        autocapitalize="off"
        {placeholder}
        bind:value={raw}
        aria-describedby="bulk-help"
      ></textarea>
      <div id="bulk-help" class="help text-meta text-muted">
        {#if kind === 'quotes'}<p>Источник можно дописать в конце строки через « | ».</p>{/if}
        {#if lines > 0}
          <p>
            Будет отправлено: <b class="text-ink tnum">{parsed.items.length}</b>
            {#if parsed.invalid.length > 0}
              · не подходят: <b class="text-error tnum">{parsed.invalid.length}</b>
              (строка {parsed.invalid
                .slice(0, 3)
                .map((x) => x.line)
                .join(', ')}{parsed.invalid.length > 3 ? '…' : ''} — {parsed.invalid[0].error.toLowerCase()})
            {/if}
            {#if parsed.duplicates > 0}· повторов: <b class="tnum">{parsed.duplicates}</b>{/if}
          </p>
        {/if}
        {#if tried && parsed.items.length === 0}
          <p class="text-error" role="alert">{lines === 0 ? 'Список пуст.' : 'Ни одна строка не подходит.'}</p>
        {/if}
      </div>
    </div>
  </form>

  {#snippet footer()}
    <button type="button" class="a-btn ghost" disabled={busy} onclick={onclose}>{result ? 'Готово' : 'Отмена'}</button>
    <button type="submit" form="bulk-form" class="a-btn primary" class:busy disabled={busy || !kind}
      >{busy ? 'Добавляем…' : `Добавить ${parsed.items.length > 0 ? parsed.items.length : ''}`.trim()}</button
    >
  {/snippet}
</AdminDialog>

<style>
  .form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .two {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 12px;
  }
  .row-label {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }
  .help {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-top: 6px;
  }
  @media (max-width: 640px) {
    .two {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
