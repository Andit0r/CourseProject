// Настройки окна печати + выбор режима/языка. Хранятся в localStorage.
import type { Lang } from './texts'
import { DEFAULT_DIFFICULTY, isDifficulty, type Difficulty } from './survival'

export type TextSize = 's' | 'm' | 'l'
export type CaretStyle = 'line' | 'block' | 'underline'
export type ModeKind = 'time' | 'words' | 'quotes' | 'code' | 'errors' | 'survival'
/** Длина цитаты: короткие (до 100 знаков), средние (101–300), длинные (301–600). */
export type QuoteLen = 'short' | 'medium' | 'long'
/** Язык сниппетов режима «Код» (совпадает с language в API). */
export type CodeLang = 'cs' | 'js' | 'sql' | 'py'

export const MODE_KINDS: readonly ModeKind[] = ['time', 'words', 'quotes', 'code', 'errors', 'survival']
export const QUOTE_LENS: readonly QuoteLen[] = ['short', 'medium', 'long']
export const CODE_LANGS: readonly CodeLang[] = ['cs', 'js', 'sql', 'py']

export const isModeKind = (v: unknown): v is ModeKind => MODE_KINDS.includes(v as ModeKind)
export const isQuoteLen = (v: unknown): v is QuoteLen => QUOTE_LENS.includes(v as QuoteLen)
export const isCodeLang = (v: unknown): v is CodeLang => CODE_LANGS.includes(v as CodeLang)

export interface Prefs {
  showKeyboard: boolean
  showFinger: boolean
  textSize: TextSize
  caret: CaretStyle
  sound: boolean
  lang: Lang
  mode: ModeKind
  /** Длительность режима «Время», целое 5..600 с. Пресеты — SECONDS_PRESETS. */
  seconds: number
  /** Количество слов режима «Слова», целое 5..500. Пресеты — WORDS_PRESETS. */
  words: number
  /** Длина цитат (режим «Цитаты»; язык цитат — общий переключатель RU/EN). */
  quoteLen: QuoteLen
  /** Язык программирования (режим «Код»). */
  codeLang: CodeLang
  /** Скорость слов в «Выживании». */
  difficulty: Difficulty
}

export const SECONDS_PRESETS = [15, 30, 60] as const
export const WORDS_PRESETS = [10, 25, 50] as const
export const SECONDS_RANGE = { min: 5, max: 600 } as const
export const WORDS_RANGE = { min: 5, max: 500 } as const

function inRangeInt(v: unknown, r: { min: number; max: number }): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= r.min && v <= r.max
}
/** Допустимая длительность забега (целое 5..600 с). */
export const isValidSeconds = (v: unknown): v is number => inRangeInt(v, SECONDS_RANGE)
/** Допустимое количество слов (целое 5..500). */
export const isValidWords = (v: unknown): v is number => inRangeInt(v, WORDS_RANGE)

export const DEFAULT_PREFS: Prefs = {
  showKeyboard: true,
  showFinger: true,
  textSize: 'm',
  caret: 'line',
  sound: false,
  lang: 'ru',
  mode: 'time',
  seconds: 30,
  words: 25,
  quoteLen: 'medium',
  codeLang: 'js',
  difficulty: DEFAULT_DIFFICULTY,
}

const KEY = 'typemaster.prefs.v1'

/** Слить сохранённое значение с умолчаниями, отбросив мусор. */
export function parsePrefs(raw: string | null): Prefs {
  const p: Prefs = { ...DEFAULT_PREFS }
  if (!raw) return p
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return p
    const o = parsed as Partial<Record<keyof Prefs, unknown>>
    if (typeof o.showKeyboard === 'boolean') p.showKeyboard = o.showKeyboard
    if (typeof o.showFinger === 'boolean') p.showFinger = o.showFinger
    if (typeof o.sound === 'boolean') p.sound = o.sound
    if (o.textSize === 's' || o.textSize === 'm' || o.textSize === 'l') p.textSize = o.textSize
    if (o.caret === 'line' || o.caret === 'block' || o.caret === 'underline') p.caret = o.caret
    if (o.lang === 'ru' || o.lang === 'en') p.lang = o.lang
    if (isModeKind(o.mode)) p.mode = o.mode
    if (isValidSeconds(o.seconds)) p.seconds = o.seconds
    if (isValidWords(o.words)) p.words = o.words
    if (isQuoteLen(o.quoteLen)) p.quoteLen = o.quoteLen
    if (isCodeLang(o.codeLang)) p.codeLang = o.codeLang
    if (isDifficulty(o.difficulty)) p.difficulty = o.difficulty
  } catch {
    /* повреждённые данные — оставляем умолчания */
  }
  return p
}

function load(): Prefs {
  try {
    return parsePrefs(localStorage.getItem(KEY))
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

export const prefs: Prefs = $state(load())

export function savePrefs(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify($state.snapshot(prefs)))
  } catch {
    /* приватный режим и т.п. — работаем без сохранения */
  }
}
