// Сборка тела POST /api/results из итога забега. Чистая функция.
import type { ResultLanguage, ResultPayload } from './api'
import { keyStats, type Keystroke, type RunSummary } from './metrics'
import type { Mode } from './typing.svelte'
import type { SurvivalSummary } from './survival'

/** Статус сохранения результата на экране итога. */
export type SaveState = 'none' | 'guest' | 'saving' | 'saved' | 'error'

const round2 = (v: number) => Math.round(v * 100) / 100
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/**
 * durationSec: для «Времени» — заданная длительность забега,
 * для остальных режимов — фактическая (округлённая, минимум 1 с).
 * language: ru/en для текстовых режимов, cs/js/sql/py для «Кода».
 */
export function buildResultPayload(mode: Mode, lang: ResultLanguage, summary: RunSummary, keys: Keystroke[]): ResultPayload {
  const durationSec = mode.kind === 'time' ? mode.seconds : Math.round(summary.durationMs / 1000)
  return {
    mode: mode.kind,
    language: lang,
    durationSec: clamp(Math.round(durationSec), 1, 3600),
    wpm: round2(Math.max(0, summary.wpm)),
    cpm: round2(Math.max(0, summary.cpm)),
    accuracy: round2(clamp(summary.accuracy, 0, 100)),
    errors: Math.max(0, Math.round(summary.errors)),
    consistency: round2(clamp(summary.consistency, 0, 100)),
    keyStats: keyStats(keys, 100),
  }
}

/** Тело POST /api/results для «Выживания»: score = слов спасено, durationSec = секунды игры (минимум 1). */
export function buildSurvivalPayload(lang: 'ru' | 'en', s: SurvivalSummary): ResultPayload {
  return {
    mode: 'survival',
    language: lang,
    durationSec: clamp(Math.round(s.durationMs / 1000), 1, 3600),
    wpm: round2(Math.max(0, s.wpm)),
    cpm: round2(Math.max(0, s.cpm)),
    accuracy: round2(clamp(s.accuracy, 0, 100)),
    errors: Math.max(0, Math.round(s.errors)),
    consistency: round2(clamp(s.consistency, 0, 100)),
    keyStats: [],
    score: Math.max(0, Math.round(s.saved)),
  }
}
