<script lang="ts">
  import { appearance, resetTheme, setCustomColor } from '../lib/theme.svelte'
  import { checkContrast, formatRatio, normalizeHex, schemeOf, type BaseColors } from '../lib/themeColors'

  type Key = keyof BaseColors
  const fields: { key: Key; label: string }[] = [
    { key: 'bg', label: 'Фон' },
    { key: 'text', label: 'Текст' },
    { key: 'accent', label: 'Акцент' },
    { key: 'error', label: 'Ошибка' },
  ]

  /** Черновики hex-полей, пока пользователь печатает; null — показываем сохранённый цвет. */
  let drafts = $state<Record<Key, string | null>>({ bg: null, text: null, accent: null, error: null })

  const checks = $derived(checkContrast(appearance.custom))
  const byKey = $derived(Object.fromEntries(checks.map((c) => [c.key, c])) as Record<Exclude<Key, 'bg'>, (typeof checks)[number]>)
  const dark = $derived(schemeOf(appearance.custom.bg) === 'dark')

  const warnings = $derived.by(() => {
    const out: string[] = []
    const r = (k: 'text' | 'accent' | 'error') => formatRatio(byKey[k].ratio)
    if (!byKey.text.ok)
      out.push(
        `Текст плохо читается на фоне: контраст ${r('text')} : 1, а нужно не меньше 4,5 : 1. ` +
          (dark ? 'Сделайте текст светлее или фон темнее.' : 'Сделайте текст темнее или фон светлее.'),
      )
    if (!byKey.accent.ok)
      out.push(`Акцент почти сливается с фоном (${r('accent')} : 1, нужно от 3 : 1) — курсор и подсказка клавиш будут плохо заметны.`)
    if (!byKey.error.ok) out.push(`Ошибки будет трудно заметить: цвет ошибки на фоне даёт ${r('error')} : 1, нужно от 3 : 1.`)
    return out
  })

  function onHexInput(key: Key, value: string) {
    drafts[key] = value
    const hex = normalizeHex(value)
    if (hex) setCustomColor(key, hex)
  }
  const invalid = (key: Key) => drafts[key] !== null && normalizeHex(drafts[key]) === null
</script>

<div class="editor">
  <div class="head">
    <h3 class="text-ui font-semibold">Свои цвета</h3>
    <span class="text-meta text-muted">{dark ? 'Тёмная схема' : 'Светлая схема'} — по яркости фона</span>
  </div>

  <div class="grid-fields">
    {#each fields as f (f.key)}
      {@const check = f.key === 'bg' ? null : byKey[f.key]}
      <div class="field">
        <label class="swatch" style:background={appearance.custom[f.key]}>
          <span class="sr-only">{f.label}: выбрать цвет</span>
          <input
            type="color"
            value={appearance.custom[f.key]}
            oninput={(e) => {
              drafts[f.key] = null
              setCustomColor(f.key, e.currentTarget.value.toLowerCase())
            }}
          />
        </label>
        <div class="min-w-0 flex-1">
          <div class="flex items-baseline justify-between gap-2">
            <label for="hex-{f.key}" class="text-meta font-medium">{f.label}</label>
            {#if check}
              <span
                class="ratio text-meta tnum"
                class:bad={!check.ok}
                title="Контраст с фоном по WCAG, норма — от {formatRatio(check.min)} : 1"
              >
                {formatRatio(check.ratio)} : 1
                <span class="sr-only">— контраст с фоном,</span>
                <span class="state">{check.ok ? 'норма' : 'мало'}</span>
              </span>
            {/if}
          </div>
          <input
            id="hex-{f.key}"
            class="hex text-meta tnum"
            class:invalid={invalid(f.key)}
            type="text"
            inputmode="text"
            maxlength="7"
            spellcheck="false"
            autocomplete="off"
            aria-invalid={invalid(f.key)}
            aria-describedby={invalid(f.key) ? `hex-err-${f.key}` : undefined}
            value={drafts[f.key] ?? appearance.custom[f.key]}
            oninput={(e) => onHexInput(f.key, e.currentTarget.value)}
            onblur={() => (drafts[f.key] = null)}
            onkeydown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
          {#if invalid(f.key)}
            <span id="hex-err-{f.key}" class="hint text-meta">Формат: #1a2b3c</span>
          {/if}
        </div>
      </div>
    {/each}
  </div>

  <div class="warnings" class:has={warnings.length > 0} role="status" aria-live="polite">
    {#each warnings as w (w)}
      <p class="warn text-meta">{w}</p>
    {/each}
    {#if warnings.length}
      <p class="text-meta">
        Тему всё равно можно использовать — это только подсказка.
        <button type="button" class="safe-reset text-meta font-semibold" onclick={resetTheme}>Вернуть «Бумагу»</button>
      </p>
    {/if}
  </div>

  <div class="foot">
    <button type="button" class="reset text-meta font-medium" onclick={resetTheme}>Сбросить</button>
    <span class="text-meta text-muted">вернёт тему «Бумага»</span>
  </div>
</div>

<style>
  .editor {
    margin-top: 10px;
    padding: 14px 16px 14px;
    border-radius: 12px;
    background: var(--color-surface);
  }
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }
  .grid-fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px 20px;
    margin-top: 12px;
  }
  @media (max-width: 520px) {
    .grid-fields {
      grid-template-columns: 1fr;
    }
  }
  .field {
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }

  .swatch {
    position: relative;
    flex: 0 0 auto;
    width: 40px;
    height: 40px;
    margin-top: 2px;
    border-radius: 10px;
    outline: 1px solid color-mix(in oklab, var(--color-ink) 12%, transparent);
    outline-offset: -1px;
    cursor: pointer;
    transition: transform var(--dur-press) var(--ease-out);
  }
  .swatch:hover {
    transform: scale(1.04);
  }
  .swatch:active {
    transform: scale(0.96);
  }
  .swatch:focus-within {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
  .swatch input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }

  .ratio {
    color: var(--color-muted);
    white-space: nowrap;
  }
  .ratio .state {
    margin-left: 4px;
    color: var(--color-ink);
  }
  .ratio.bad,
  .ratio.bad .state {
    color: var(--color-error);
    font-weight: 600;
  }

  .hex {
    display: block;
    width: 100%;
    margin-top: 3px;
    padding: 5px 8px;
    border-radius: 7px;
    background: var(--color-bg);
    color: var(--color-ink);
    text-transform: lowercase;
  }
  .hex:hover {
    background: var(--color-sunken);
  }
  .hex:focus-visible {
    border-radius: 7px;
  }
  .hex.invalid {
    color: var(--color-error);
    background: var(--color-error-soft);
  }
  .hint {
    display: block;
    margin-top: 2px;
    color: var(--color-error);
  }

  /* Предупреждение всегда в своих фиксированных цветах: оно должно читаться даже тогда,
     когда выбранные цвета темы нечитаемы. */
  .warnings.has {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 8px;
    background: #fff1e6;
    color: #3a1a06;
  }
  .safe-reset {
    margin-left: 4px;
    border-radius: 4px;
    color: #8a2c00;
    text-decoration: underline;
    text-underline-offset: 3px;
    transition: transform var(--dur-press) var(--ease-out);
  }
  .safe-reset:hover {
    color: #5c1d00;
  }
  .safe-reset:active {
    transform: scale(0.98);
  }
  .safe-reset:focus-visible {
    outline-color: #8a2c00;
  }

  .foot {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 12px;
  }
  .reset {
    padding: 7px 14px;
    border-radius: 8px;
    background: var(--color-sunken);
    color: var(--color-ink);
    transition: transform var(--dur-press) var(--ease-out);
  }
  .reset:hover {
    background: color-mix(in oklab, var(--color-sunken), var(--color-ink) 8%);
  }
  .reset:active {
    transform: scale(0.97);
  }
</style>
