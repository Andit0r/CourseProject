// Личный рекорд режима «Выживание»: localStorage, ключ — сложность + язык.
import type { Difficulty } from './survival'

export type Bests = Record<string, number>

const KEY = 'typemaster.survival.best.v1'

export const bestKey = (d: Difficulty, lang: 'ru' | 'en'): string => `${d}:${lang}`

/** Безопасный разбор: только неотрицательные целые, мусор отбрасывается. */
export function parseBests(raw: string | null): Bests {
  const out: Bests = {}
  if (!raw) return out
  try {
    const o: unknown = JSON.parse(raw)
    if (!o || typeof o !== 'object' || Array.isArray(o)) return out
    for (const [k, v] of Object.entries(o)) {
      if (/^(calm|grow|hard):(ru|en)$/.test(k) && typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 1e6) out[k] = v
    }
  } catch {
    /* повреждённые данные */
  }
  return out
}

/** Учесть результат: новый рекорд — строго больше прежнего (и больше нуля). */
export function applyScore(bests: Bests, key: string, score: number): { bests: Bests; best: number; isNew: boolean } {
  const prev = bests[key] ?? 0
  if (Number.isInteger(score) && score > prev) return { bests: { ...bests, [key]: score }, best: score, isNew: true }
  return { bests, best: prev, isNew: false }
}

export function loadBests(): Bests {
  try {
    return parseBests(localStorage.getItem(KEY))
  } catch {
    return {}
  }
}

export function saveBests(b: Bests): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(b))
  } catch {
    /* приватный режим и т.п. */
  }
}
