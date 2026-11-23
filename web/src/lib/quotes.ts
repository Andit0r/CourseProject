// Режимы «Цитаты» и «Код»: загрузка данных и выбор случайного текста.
// Запасные данные: src/data/quotes/*.json, src/data/code/*.json — массивы { t: текст, s: источник }.
import { loadContent } from './content'
import type { Lang } from './texts'
import type { CodeLang, QuoteLen } from './settings.svelte'

export interface TextItem {
  /** Текст (у кода — с '\n' и отступами по два пробела). */
  t: string
  /** Источник: автор/произведение или сайт. */
  s: string
}

/** Границы длины цитат в знаках (включительно). */
export const QUOTE_LEN_RANGE: Record<QuoteLen, { min: number; max: number }> = {
  short: { min: 0, max: 100 },
  medium: { min: 101, max: 300 },
  long: { min: 301, max: 600 },
}

export const QUOTE_LEN_LABEL: Record<QuoteLen, string> = { short: 'Короткие', medium: 'Средние', long: 'Длинные' }

export const CODE_LANG_LABEL: Record<CodeLang, string> = { cs: 'C#', js: 'JS', sql: 'SQL', py: 'Python' }
/** Полное название языка — для подписи результата. */
export const CODE_LANG_NAME: Record<CodeLang, string> = { cs: 'C#', js: 'JavaScript', sql: 'SQL', py: 'Python' }

export function quoteLenOf(text: string): QuoteLen {
  const n = text.length
  return n <= QUOTE_LEN_RANGE.short.max ? 'short' : n <= QUOTE_LEN_RANGE.medium.max ? 'medium' : 'long'
}

/**
 * Привести цитату к символам, которые есть на клавиатуре: тире → дефис, многоточие → три точки,
 * неразрывные пробелы и повторы пробелов → один пробел.
 */
export function normalizeQuote(text: string): string {
  return text
    .replace(/[–—−]/g, '-')
    .replace(/…/g, '...')
    .replace(/[   ]/g, ' ')
    .replace(/[«»“”„]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/ {2,}/g, ' ')
    .trim()
}

/** Источник для экрана результата: «А. П. Чехов - Верочка.» → «А. П. Чехов, Верочка». */
export function formatSource(s: string): string {
  return normalizeQuote(s)
    .replace(/\s+-\s+/g, ', ')
    .replace(/[.\s]+$/, '')
}

/**
 * Случайный элемент, не равный только что показанному (`prevText`), если есть из чего выбирать.
 * `filter` — дополнительное условие (длина цитаты); если ему ничего не подходит, берём из всех.
 */
export function pickItem(
  items: readonly TextItem[],
  prevText: string | null,
  rnd: () => number = Math.random,
  filter: (it: TextItem) => boolean = () => true,
): TextItem | null {
  if (items.length === 0) return null
  let pool = items.filter(filter)
  if (pool.length === 0) pool = items.slice()
  if (pool.length > 1 && prevText !== null) {
    const rest = pool.filter((it) => it.t !== prevText)
    if (rest.length > 0) pool = rest
  }
  const i = Math.min(pool.length - 1, Math.floor(rnd() * pool.length))
  return pool[i]
}

/** Случайная цитата нужной длины (по нормализованному тексту), без повтора предыдущей. */
export function pickQuote(
  items: readonly TextItem[],
  len: QuoteLen,
  prevText: string | null,
  rnd: () => number = Math.random,
): TextItem | null {
  const { min, max } = QUOTE_LEN_RANGE[len]
  return pickItem(items, prevText, rnd, (it) => it.t.length >= min && it.t.length <= max)
}

/** Спецсимволы задания (всё, кроме букв, цифр и пробелов) — в порядке первого появления. */
export function specialChars(text: string): string[] {
  const seen = new Set<string>()
  for (const ch of text) if (!/[\p{L}\p{N}\s]/u.test(ch)) seen.add(ch)
  return [...seen]
}

// ---- загрузка ----
// Источник — сервер или, при отказе, встроенные файлы (см. content.ts).

/** Цитаты языка; тексты нормализованы к символам клавиатуры. */
export async function loadQuotes(lang: Lang): Promise<TextItem[]> {
  const items = await loadContent('quotes', lang)
  return items.map((q) => ({ t: normalizeQuote(q.t), s: q.s ?? '' })).filter((q) => q.t.length > 0)
}

/** Сниппеты кода; '\r' и хвостовые пробелы строк убраны, не-ASCII сниппеты пропущены. */
export async function loadCode(lang: CodeLang): Promise<TextItem[]> {
  const items = await loadContent('code', lang)
  return items
    .map((c) => ({ t: normalizeCode(c.t), s: c.s ?? '' }))
    .filter((c) => c.t.length > 0 && !/[^\x00-\x7F]/.test(c.t))
}

export function normalizeCode(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '  ')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/^\n+|\n+$/g, '')
}
