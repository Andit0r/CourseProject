// «Работа над ошибками»: текст из слов, в которых чаще встречаются слабые буквы пользователя.
// Чистые функции без DOM и Svelte; случайность подключается параметром `rnd` (для тестов).
import type { Lang } from './texts'

/** Ответ GET /api/results/me/weak-keys. */
export interface WeakKey {
  key: string
  hits: number
  misses: number
  /** Доля ошибочных нажатий, 0..1. */
  missRate: number
}

const ALPHABET: Record<Lang, RegExp> = {
  ru: /^[а-яё]$/,
  en: /^[a-z]$/,
}

/**
 * Слабые буквы алфавита языка: одна буква (в нижнем регистре), есть промахи, без дублей.
 * Порядок как пришёл с сервера (по доле промахов).
 */
export function weakLetters(keys: readonly WeakKey[], lang: Lang): WeakKey[] {
  const out: WeakKey[] = []
  const seen = new Set<string>()
  for (const k of keys) {
    if (!k || typeof k.key !== 'string') continue
    const key = k.key.toLowerCase()
    const rate = Number(k.missRate)
    if (!ALPHABET[lang].test(key) || seen.has(key) || !(rate > 0)) continue
    seen.add(key)
    out.push({ ...k, key, missRate: Math.min(1, rate) })
  }
  return out
}

/** Вес слова — сумма missRate его букв (с повторами): «ыры» при слабой «ы» весит вдвое больше «ты». */
export function wordWeight(word: string, rates: ReadonlyMap<string, number>): number {
  let w = 0
  for (const ch of word) w += rates.get(ch) ?? 0
  return w
}

/** Доля слов без слабых букв в тексте (примерно): такие слова допускаются, но редко. */
export const FILLER_SHARE = 0.1

/**
 * Веса выбора для каждого слова списка. Слова со слабыми буквами — пропорционально сумме missRate;
 * слова без них делят между собой FILLER_SHARE общего веса. Если слабых букв нет ни в одном слове —
 * равные веса.
 */
export function wordWeights(words: readonly string[], weak: readonly WeakKey[]): number[] {
  const rates = new Map(weak.map((k) => [k.key, k.missRate]))
  const raw = words.map((w) => wordWeight(w, rates))
  const positive = raw.reduce((a, b) => a + b, 0)
  const zeros = raw.filter((w) => w === 0).length
  if (positive === 0) return words.map(() => 1)
  if (zeros === 0) return raw
  const filler = (positive * FILLER_SHARE) / (1 - FILLER_SHARE) / zeros
  return raw.map((w) => (w === 0 ? filler : w))
}

/** Взвешенный выбор индекса, исключая `exclude` (если есть из чего выбирать). */
export function pickWeighted(weights: readonly number[], exclude: number, rnd: () => number): number {
  let total = 0
  for (let i = 0; i < weights.length; i++) if (i !== exclude) total += weights[i]
  if (total <= 0) return weights.length > 0 ? 0 : -1
  let r = rnd() * total
  let last = -1
  for (let i = 0; i < weights.length; i++) {
    if (i === exclude || weights[i] <= 0) continue
    last = i
    if (r < weights[i]) return i
    r -= weights[i]
  }
  return last // rnd() вернул ~1 — берём последний подходящий
}

/**
 * Текст из `count` слов списка `words`, подобранных по слабым буквам `weak` (уже отфильтрованных
 * weakLetters). Одно и то же слово не идёт два раза подряд.
 */
export function makeWeakText(
  words: readonly string[],
  weak: readonly WeakKey[],
  count: number,
  rnd: () => number = Math.random,
): string {
  if (words.length === 0 || count <= 0) return ''
  const weights = wordWeights(words, weak)
  const out: string[] = []
  let prev = -1
  for (let i = 0; i < count; i++) {
    const idx = pickWeighted(weights, words.length > 1 ? prev : -1, rnd)
    out.push(words[idx])
    prev = idx
  }
  return out.join(' ')
}
