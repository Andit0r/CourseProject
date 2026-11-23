<script lang="ts">
  // Добавление и правка категории.
  import { adminApi, type AdminCategory, type TextKind, type TextLanguage } from '../../lib/adminApi'
  import { KINDS, KIND_LABEL, LANGUAGE_LABEL, adminErrorText, hasErrors, languagesFor, validateCategory } from '../../lib/admin'
  import { rise } from '../../lib/motion'
  import AdminDialog from './AdminDialog.svelte'

  let {
    category = null,
    guard,
    onsaved,
    onclose,
  }: {
    /** null — новая категория. */
    category?: AdminCategory | null
    guard: (e: unknown) => boolean
    onsaved: () => void
    onclose: () => void
  } = $props()

  const initial = (() => ({ name: category?.name ?? '', kind: category?.kind ?? 'words', language: category?.language ?? 'ru' }))()
  let name = $state(initial.name)
  let kind = $state<TextKind | ''>(initial.kind)
  let language = $state<TextLanguage | ''>(initial.language)
  let submitted = $state(false)
  let busy = $state(false)
  let serverError = $state<string | null>(null)

  const langs = $derived(languagesFor(kind))
  const errors = $derived(submitted ? validateCategory({ name, kind, language }) : {})

  function setKind(k: TextKind) {
    kind = k
    if (language && !languagesFor(k).includes(language)) language = languagesFor(k)[0]
  }

  async function save(e: SubmitEvent) {
    e.preventDefault()
    if (busy) return
    submitted = true
    serverError = null
    const errs = validateCategory({ name, kind, language })
    if (hasErrors(errs) || !kind || !language) {
      ;(e.currentTarget as HTMLFormElement).querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      return
    }
    busy = true
    try {
      const body = { name: name.trim(), kind, language }
      if (category) await adminApi.updateCategory(category.id, body)
      else await adminApi.createCategory(body)
      busy = false
      onsaved()
      onclose()
    } catch (err) {
      busy = false
      if (!guard(err)) serverError = adminErrorText(err, 'Категория с таким названием уже есть.')
    }
  }
</script>

<AdminDialog title={category ? 'Правка категории' : 'Новая категория'} size="sm" {busy} {onclose}>
  <form id="cat-form" class="form" novalidate onsubmit={save}>
    {#if serverError}
      <p class="a-msg-error" role="alert" in:rise={{ y: -4, duration: 200 }}>{serverError}</p>
    {/if}
    <div>
      <label class="a-label" for="cat-name">Название</label>
      <input
        id="cat-name"
        class="a-field"
        type="text"
        maxlength="60"
        autocomplete="off"
        bind:value={name}
        aria-invalid={errors.name ? 'true' : undefined}
        aria-describedby={errors.name ? 'cat-name-err' : undefined}
      />
      {#if errors.name}<p id="cat-name-err" class="err text-meta">{errors.name}</p>{/if}
    </div>
    <div>
      <label class="a-label" for="cat-kind">Вид</label>
      <span class="a-select">
        <select id="cat-kind" class="a-field" value={kind} onchange={(e) => setKind(e.currentTarget.value as TextKind)}>
          {#each KINDS as k (k)}<option value={k}>{KIND_LABEL[k]}</option>{/each}
        </select>
      </span>
    </div>
    <div>
      <label class="a-label" for="cat-lang">Язык</label>
      <span class="a-select">
        <select
          id="cat-lang"
          class="a-field"
          bind:value={language}
          aria-invalid={errors.language ? 'true' : undefined}
          aria-describedby={errors.language ? 'cat-lang-err' : undefined}
        >
          {#each langs as l (l)}<option value={l}>{LANGUAGE_LABEL[l]}</option>{/each}
        </select>
      </span>
      {#if errors.language}<p id="cat-lang-err" class="err text-meta">{errors.language}</p>{/if}
    </div>
  </form>
  {#snippet footer()}
    <button type="button" class="a-btn ghost" disabled={busy} onclick={onclose}>Отмена</button>
    <button type="submit" form="cat-form" class="a-btn primary" class:busy disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
  {/snippet}
</AdminDialog>

<style>
  .form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .err {
    margin-top: 4px;
    color: var(--color-error);
  }
</style>
