// Настройки внешнего вида (тема + звук клавиш): формат, безопасный разбор, слияние с сервером.
// Чистые функции, без Svelte и DOM.
import { normalizeHex, PAPER_BASE, PRESETS, type BaseColors, type ThemeId } from './themeColors'

export type SoundKind = 'soft' | 'mech' | 'typewriter' | 'tick'

export const SOUND_KINDS: { id: SoundKind; name: string; note: string }[] = [
  { id: 'soft', name: 'Мягкий', note: 'Глухой и спокойный' },
  { id: 'mech', name: 'Механика', note: 'Щелчок и упор клавиши' },
  { id: 'typewriter', name: 'Печатная машинка', note: 'Звонкий удар' },
  { id: 'tick', name: 'Тихий щелчок', note: 'Едва слышно' },
]

export interface AppearanceSettings {
  v: 1
  theme: ThemeId
  custom: BaseColors
  sound: { kind: SoundKind; volume: number }
}

export const DEFAULT_VOLUME = 0.6

export function defaultSettings(): AppearanceSettings {
  return { v: 1, theme: 'paper', custom: { ...PAPER_BASE }, sound: { kind: 'soft', volume: DEFAULT_VOLUME } }
}

const THEME_IDS: readonly string[] = [...PRESETS.map((p) => p.id), 'custom']
const SOUND_IDS: readonly string[] = SOUND_KINDS.map((s) => s.id)

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Разобрать что угодно (объект с сервера, JSON из localStorage) в корректные настройки.
 * Каждое поле проверяется отдельно: мусор заменяется значением из `fallback`.
 */
export function parseSettings(raw: unknown, fallback: AppearanceSettings = defaultSettings()): AppearanceSettings {
  const out: AppearanceSettings = {
    v: 1,
    theme: fallback.theme,
    custom: { ...fallback.custom },
    sound: { ...fallback.sound },
  }
  let o: unknown = raw
  if (typeof raw === 'string') {
    try {
      o = JSON.parse(raw)
    } catch {
      return out
    }
  }
  if (!isObj(o)) return out

  if (typeof o.theme === 'string' && THEME_IDS.includes(o.theme)) out.theme = o.theme as ThemeId
  if (isObj(o.custom)) {
    for (const k of ['bg', 'text', 'accent', 'error'] as const) {
      const h = normalizeHex(o.custom[k])
      if (h) out.custom[k] = h
    }
  }
  if (isObj(o.sound)) {
    const { kind, volume } = o.sound
    if (typeof kind === 'string' && SOUND_IDS.includes(kind)) out.sound.kind = kind as SoundKind
    if (typeof volume === 'number' && Number.isFinite(volume)) out.sound.volume = Math.min(1, Math.max(0, volume))
  }
  return out
}

export interface LoginMerge {
  settings: AppearanceSettings
  /** Нужно отправить итоговые настройки на сервер (там пусто). */
  push: boolean
}

/**
 * После входа: если на сервере уже есть настройки — они главнее (недостающие поля берём из локальных);
 * если сервер вернул null/не объект — оставляем локальные и отправляем их на сервер.
 */
export function mergeOnLogin(server: unknown, local: AppearanceSettings): LoginMerge {
  if (!isObj(server)) return { settings: parseSettings(local), push: true }
  return { settings: parseSettings(server, local), push: false }
}

export function sameSettings(a: AppearanceSettings, b: AppearanceSettings): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
