// Чистая логика панели администратора: вкладки и хэш, query-строки, подписи, даты,
// обрезка текста, клиентская валидация текстов и категорий, разбор списка для массового добавления.
import { ApiError } from './api'
import { pluralRu } from './metrics'
import type { AdminText, TextKind, TextLanguage } from './adminApi'

// ---- вкладки ----

export type AdminTab = 'review' | 'users' | 'texts' | 'categories'

export const ADMIN_TABS: readonly { id: AdminTab; label: string }[] = [
  { id: 'review', label: 'Проверка' },
  { id: 'users', label: 'Пользователи' },
  { id: 'texts', label: 'Тексты' },
  { id: 'categories', label: 'Категории' },
]

const TAB_IDS = ADMIN_TABS.map((t) => t.id)

/** Хэш страницы админки: «#/admin» или «#/admin/<вкладка>» (с хвостом после «?» или «/»). */
export function isAdminHash(hash: string): boolean {
  return hash === '#/admin' || hash.startsWith('#/admin/') || hash.startsWith('#/admin?')
}

/** Вкладка из хэша; неизвестная или пустая — «Проверка». */
export function adminTabFromHash(hash: string): AdminTab {
  if (!isAdminHash(hash)) return 'review'
  const rest = hash.slice('#/admin'.length).replace(/^\//, '')
  const id = rest.split(/[/?#]/)[0]
  return (TAB_IDS as string[]).includes(id) ? (id as AdminTab) : 'review'
}

export function adminTabHash(tab: AdminTab): string {
  return `#/admin/${tab}`
}

// ---- запросы ----

export type QueryValue = string | number | boolean | null | undefined

/** «?a=1&b=x» без пустых значений (null, undefined, '' и строки из пробелов); пусто — ''. */
export function buildQuery(params: Record<string, QueryValue>): string {
  const parts: string[] = []
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined) continue
    if (typeof v === 'number' && !Number.isFinite(v)) continue
    const s = typeof v === 'string' ? v.trim() : String(v)
    if (s === '') continue
    parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(s)}`)
  }
  return parts.length ? `?${parts.join('&')}` : ''
}

/** Что делать с ошибкой запроса: 401 — выйти, 403 — показать «Доступ только для администраторов». */
export function authFailure(e: unknown): 'logout' | 'forbidden' | null {
  if (!(e instanceof ApiError)) return null
  if (e.status === 401) return 'logout'
  if (e.status === 403) return 'forbidden'
  return null
}

// Общий разборщик ошибок (api.ts) подставляет «логин занят» на 409 с нерусским текстом сервера —
// в админке это сбивает с толку. Такие подстановки заменяем на понятное сообщение по месту.
const AUTH_GUESSES = new Set(['Этот логин уже занят.', 'Эта почта уже используется.'])

/** Текст ошибки для показа в админке. `conflict` — что сказать на 409 без русского текста сервера. */
export function adminErrorText(e: unknown, conflict = 'Действие конфликтует с текущими данными.'): string {
  if (e instanceof ApiError) {
    if (e.status === 409 && AUTH_GUESSES.has(e.message)) return conflict
    return e.message
  }
  return e instanceof Error && e.message ? e.message : 'Что-то пошло не так.'
}

// ---- пагинация ----

export function pageCount(total: number, pageSize: number): number {
  if (!Number.isFinite(total) || total <= 0 || pageSize <= 0) return 1
  return Math.max(1, Math.ceil(total / pageSize))
}

/** «стр. 2 из 5». */
export function pageLabel(page: number, total: number, pageSize: number): string {
  const pages = pageCount(total, pageSize)
  return `стр. ${Math.min(Math.max(1, page), pages)} из ${pages}`
}

// ---- подписи ----

export const KIND_LABEL: Record<TextKind, string> = { words: 'Слова', quotes: 'Цитаты', code: 'Код' }
export const KINDS: readonly TextKind[] = ['words', 'quotes', 'code']

export const LANGUAGE_LABEL: Record<TextLanguage, string> = {
  ru: 'Русский',
  en: 'Английский',
  cs: 'C#',
  js: 'JavaScript',
  sql: 'SQL',
  py: 'Python',
}
export const LANGUAGES: readonly TextLanguage[] = ['ru', 'en', 'cs', 'js', 'sql', 'py']

/** Языки, допустимые для вида текста: слова и цитаты — ru/en, код — языки программирования. */
export function languagesFor(kind: TextKind | '' | null | undefined): TextLanguage[] {
  if (kind === 'code') return ['cs', 'js', 'sql', 'py']
  if (kind === 'words' || kind === 'quotes') return ['ru', 'en']
  return [...LANGUAGES]
}

export function languageFits(kind: TextKind, language: TextLanguage): boolean {
  return languagesFor(kind).includes(language)
}

export function textStatusLabel(isPublished: boolean): string {
  return isPublished ? 'Опубликован' : 'Черновик'
}

export function roleLabel(role: string): string {
  return role === 'Admin' ? 'Админ' : 'Пользователь'
}

export function isAdminRole(role: string | null | undefined): boolean {
  return role === 'Admin'
}

/** Совпадение ников без учёта регистра (своя строка в таблице пользователей). */
export function sameUser(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false
  return a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0
}

export function itemsCount(n: number): string {
  return `${n} ${pluralRu(n, ['элемент', 'элемента', 'элементов'])}`
}

export function textsCount(n: number): string {
  return `${n} ${pluralRu(n, ['текст', 'текста', 'текстов'])}`
}

export function charsCount(n: number): string {
  return `${n} ${pluralRu(n, ['знак', 'знака', 'знаков'])}`
}

/** «Добавлено 12, пропущено 3». */
export function bulkResultText(created: number, skipped: number): string {
  return `Добавлено ${Math.max(0, created)}, пропущено ${Math.max(0, skipped)}`
}

// ---- даты ----

const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
const pad2 = (n: number) => String(n).padStart(2, '0')

/** «19 окт 2025» по локальному времени; некорректная дата — «—». */
export function formatDay(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`
}

/** «Сегодня, 14:05», «Вчера, 09:12», «19 окт, 10:00», «19 окт 2025, 10:00». */
export function formatWhen(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (day === today.getTime()) return `Сегодня, ${time}`
  if (day === yesterday.getTime()) return `Вчера, ${time}`
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
  return `${d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`}, ${time}`
}

// ---- тексты ----

/** Одна строка для таблицы: пробелы и переводы строк схлопнуты, длиннее `max` — с многоточием. */
export function previewText(content: string, max = 70): string {
  const flat = String(content ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (flat.length <= max) return flat
  return flat.slice(0, Math.max(1, max - 1)).trimEnd() + '…'
}

/** Приведение текста перед отправкой: код — без пустых строк в начале и пробелов в конце, остальное — trim и одинарные пробелы. */
export function normalizeContent(kind: TextKind, content: string): string {
  const s = String(content ?? '').replace(/\r\n?/g, '\n')
  if (kind === 'code') return s.replace(/^\s*\n/, '').replace(/\s+$/, '')
  return s.replace(/\s+/g, ' ').trim()
}

export const TEXT_LIMITS: Record<TextKind, { min: number; max: number }> = {
  words: { min: 1, max: 30 },
  quotes: { min: 20, max: 600 },
  code: { min: 15, max: 400 },
}

/** Простая проверка на клиенте (сервер проверяет то же и строже). null — всё в порядке. */
export function validateText(kind: TextKind, content: string): string | null {
  const s = normalizeContent(kind, content)
  const { min, max } = TEXT_LIMITS[kind]
  if (s === '') return 'Введите текст.'
  if (kind === 'words' && /\s/.test(s)) return 'Слово — без пробелов.'
  if (kind === 'code' && /[^\x00-\x7F]/.test(s)) return 'Код — только латиница и ASCII-символы.'
  if (s.length < min) return `Слишком коротко: нужно от ${min} до ${max} знаков.`
  if (s.length > max) return `Слишком длинно: нужно от ${min} до ${max} знаков.`
  return null
}

export interface BulkItem {
  content: string
  source?: string
}

export interface BulkParse {
  /** Годные элементы (без повторов внутри списка). */
  items: BulkItem[]
  /** Непустые строки, не прошедшие проверку: номер строки (с 1) и причина. */
  invalid: { line: number; error: string }[]
  /** Повторы внутри списка. */
  duplicates: number
}

/**
 * Список «по одному на строку». Пустые строки пропускаются.
 * Для цитат источник можно дописать через « | » в конце строки.
 */
export function parseBulk(raw: string, kind: TextKind): BulkParse {
  const items: BulkItem[] = []
  const invalid: { line: number; error: string }[] = []
  const seen = new Set<string>()
  let duplicates = 0
  String(raw ?? '')
    .split(/\r\n?|\n/)
    .forEach((line, i) => {
      if (line.trim() === '') return
      let content = line
      let source: string | undefined
      if (kind === 'quotes') {
        const at = line.lastIndexOf(' | ')
        if (at >= 0) {
          content = line.slice(0, at)
          source = line.slice(at + 3).trim() || undefined
        }
      }
      content = normalizeContent(kind, content)
      const error = validateText(kind, content)
      if (error) {
        invalid.push({ line: i + 1, error })
        return
      }
      if (seen.has(content)) {
        duplicates++
        return
      }
      seen.add(content)
      items.push(source ? { content, source } : { content })
    })
  return { items, invalid, duplicates }
}

/** Количество непустых строк (элементов) в списке. */
export function bulkLineCount(raw: string): number {
  return String(raw ?? '')
    .split(/\r\n?|\n/)
    .filter((l) => l.trim() !== '').length
}

// ---- категории ----

export interface CategoryForm {
  name: string
  kind: TextKind | ''
  language: TextLanguage | ''
}

export type CategoryErrors = Partial<Record<keyof CategoryForm, string>>

export function validateCategory(f: CategoryForm): CategoryErrors {
  const e: CategoryErrors = {}
  const name = f.name.trim()
  if (name === '') e.name = 'Введите название.'
  else if (name.length < 2) e.name = 'Название не короче 2 знаков.'
  else if (name.length > 60) e.name = 'Название не длиннее 60 знаков.'
  if (!f.kind) e.kind = 'Выберите вид.'
  if (!f.language) e.language = 'Выберите язык.'
  else if (f.kind && !languageFits(f.kind, f.language)) e.language = 'Язык не подходит к виду.'
  return e
}

export function hasErrors(e: object): boolean {
  return Object.values(e).some(Boolean)
}

/** Вид текста по категории (для моноширинного поля и подсказок). */
export function kindOfCategory(categories: readonly { id: number | string; kind: TextKind }[], id: number | string | ''): TextKind | null {
  if (id === '' || id === null || id === undefined) return null
  return categories.find((c) => String(c.id) === String(id))?.kind ?? null
}

/** Метка «Категория · язык» для строки текста. */
export function textCategoryLabel(t: Pick<AdminText, 'categoryName' | 'language'>): string {
  const lang = (LANGUAGE_LABEL as Record<string, string>)[t.language]
  if (!lang) return t.categoryName
  return `${t.categoryName} · ${t.language === 'ru' || t.language === 'en' ? lang.toLowerCase() : lang}`
}
