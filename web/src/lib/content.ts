// Тексты для режимов: сначала сервер (GET /api/content), при любом отказе — встроенные файлы.
// Ошибки сервера не показываются пользователю: молча берём запасной вариант.
import { request } from './api'
import { WORDS } from './words'

export type ContentKind = 'words' | 'quotes' | 'code'
export type ContentLanguage = 'ru' | 'en' | 'cs' | 'js' | 'sql' | 'py'

export interface ContentItem {
  /** Текст: слово, цитата или сниппет кода (с '\n'). */
  t: string
  /** Источник; null — не указан. */
  s: string | null
}

/** Общий таймаут запроса к серверу. */
export const CONTENT_TIMEOUT_MS = 4000
/** Сколько живёт запасной вариант после сбоя, прежде чем снова попробуем API. */
export const FALLBACK_TTL_MS = 60_000

interface Entry {
  promise: Promise<ContentItem[]>
  /** null — до завершения загрузки или навсегда (ответ API); иначе момент, после которого пробуем снова. */
  expires: number | null
  /** Результат, когда загрузка завершилась (для синхронной проверки peekContent). */
  items: ContentItem[] | null
}

const cache = new Map<string, Entry>()

/** Сбросить кэш (для тестов). */
export function resetContentCache(): void {
  cache.clear()
}

/** Оставить только элементы с непустой строкой t; s — строка или null. */
export function parseItems(data: unknown): ContentItem[] {
  const items = data && typeof data === 'object' ? (data as { items?: unknown }).items : null
  if (!Array.isArray(items)) return []
  const out: ContentItem[] = []
  for (const it of items) {
    if (!it || typeof it !== 'object') continue
    const { t, s } = it as { t?: unknown; s?: unknown }
    if (typeof t !== 'string' || t.trim() === '') continue
    out.push({ t, s: typeof s === 'string' && s.trim() !== '' ? s : null })
  }
  return out
}

async function fromApi(kind: ContentKind, language: ContentLanguage): Promise<ContentItem[]> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), CONTENT_TIMEOUT_MS)
  try {
    const data = await request<unknown>(
      `/content?kind=${encodeURIComponent(kind)}&language=${encodeURIComponent(language)}`,
      { signal: ctrl.signal },
    )
    return parseItems(data)
  } catch {
    return []
  } finally {
    clearTimeout(timer)
  }
}

type Loader = () => Promise<{ default: Array<{ t: string; s: string }> }>
const QUOTE_FILES: Record<string, Loader> = {
  ru: () => import('../data/quotes/ru.json'),
  en: () => import('../data/quotes/en.json'),
}
const CODE_FILES: Record<string, Loader> = {
  cs: () => import('../data/code/cs.json'),
  js: () => import('../data/code/js.json'),
  sql: () => import('../data/code/sql.json'),
  py: () => import('../data/code/py.json'),
}

/** Встроенный запасной вариант. */
export async function loadBuiltin(kind: ContentKind, language: ContentLanguage): Promise<ContentItem[]> {
  if (kind === 'words') {
    const list = (WORDS as Record<string, string[] | undefined>)[language]
    return (list ?? []).map((t) => ({ t, s: null }))
  }
  const loader = (kind === 'quotes' ? QUOTE_FILES : CODE_FILES)[language]
  if (!loader) return []
  const m = await loader()
  return m.default.map((x) => ({ t: x.t, s: x.s ?? null }))
}

/** Готовый (уже загруженный и не просроченный) результат или null — без ожидания и запросов. */
export function peekContent(kind: ContentKind, language: ContentLanguage): ContentItem[] | null {
  const hit = cache.get(`${kind}:${language}`)
  if (!hit || !hit.items) return null
  return hit.expires === null || Date.now() < hit.expires ? hit.items : null
}

/**
 * Тексты с сервера или, если не вышло, встроенные. Ответ API кэшируется на сессию,
 * запасной вариант — на 60 с. Параллельные вызовы с одним ключом делят один Promise.
 */
export function loadContent(kind: ContentKind, language: ContentLanguage): Promise<ContentItem[]> {
  const key = `${kind}:${language}`
  const hit = cache.get(key)
  if (hit && (hit.expires === null || Date.now() < hit.expires)) return hit.promise

  const entry: Entry = { promise: undefined as unknown as Promise<ContentItem[]>, expires: null, items: null }
  entry.promise = (async () => {
    const server = await fromApi(kind, language)
    if (server.length > 0) return (entry.items = server)
    const items = await loadBuiltin(kind, language)
    entry.expires = Date.now() + FALLBACK_TTL_MS
    return (entry.items = items)
  })()
  // не удалось даже запасной вариант (сбой загрузки чанка) — не кэшируем
  entry.promise.catch(() => {
    if (cache.get(key) === entry) cache.delete(key)
  })
  cache.set(key, entry)
  return entry.promise
}
