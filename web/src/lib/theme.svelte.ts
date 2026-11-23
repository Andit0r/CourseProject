// Стор внешнего вида: выбранная тема, кастомные цвета, звук клавиш.
// Применяет токены к :root, хранит всё в localStorage и синхронизирует с аккаунтом.
import { untrack } from 'svelte'
import { auth } from './auth.svelte'
import { prefersReducedMotion } from './motion'
import { fetchSettings, saveSettings } from './settingsApi'
import { PAPER_BASE, schemeOf, tokensFor, baseFor, TOKEN_NAMES, type BaseColors, type ThemeId } from './themeColors'
import { mergeOnLogin, parseSettings, defaultSettings, type AppearanceSettings, type SoundKind } from './themeSettings'

const KEY = 'typemaster.appearance.v1'
/** Готовые значения CSS-переменных для inline-скрипта в index.html (применяются до первой отрисовки). */
export const VARS_KEY = 'typemaster.theme.vars'

function load(): AppearanceSettings {
  try {
    return parseSettings(localStorage.getItem(KEY))
  } catch {
    return defaultSettings()
  }
}

export const appearance: AppearanceSettings = $state(load())

function snapshot(): AppearanceSettings {
  return $state.snapshot(appearance) as AppearanceSettings
}

// ---- применение к странице ----

/** Применить тему к документу. animate — плавная смена (кросс-фейд через View Transitions, если есть). */
export function applyTheme(animate = false): void {
  if (typeof document === 'undefined') return
  const run = () => writeVars()
  type VT = { ready?: Promise<unknown>; finished?: Promise<unknown>; updateCallbackDone?: Promise<unknown> }
  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT }
  if (animate && typeof doc.startViewTransition === 'function' && !prefersReducedMotion()) {
    try {
      const vt = doc.startViewTransition(run)
      // быстрая смена тем (стрелками) пропускает предыдущий переход — это не ошибка
      for (const p of [vt?.ready, vt?.finished, vt?.updateCallbackDone]) p?.catch(() => {})
      return
    } catch {
      /* не вышло — применяем сразу */
    }
  }
  run()
}

function writeVars(): void {
  const s = snapshot()
  const root = document.documentElement
  const tokens = tokensFor(s.theme, s.custom)
  const scheme = schemeOf(tokens.bg)
  const vars: Record<string, string> = {}
  for (const name of TOKEN_NAMES) {
    const prop = `--color-${name}`
    if (s.theme === 'paper') root.style.removeProperty(prop)
    else {
      root.style.setProperty(prop, tokens[name])
      vars[prop] = tokens[name]
    }
  }
  root.dataset.theme = s.theme
  root.dataset.scheme = scheme
  root.style.colorScheme = scheme
  try {
    localStorage.setItem(VARS_KEY, JSON.stringify({ theme: s.theme, scheme, vars }))
  } catch {
    /* хранилище недоступно */
  }
}

// ---- сохранение ----

function saveLocal(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(snapshot()))
  } catch {
    /* приватный режим и т.п. */
  }
}

let edits = 0
let pushTimer: ReturnType<typeof setTimeout> | null = null

function schedulePush(): void {
  if (!auth.user) return
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = setTimeout(() => {
    pushTimer = null
    if (!auth.user) return
    // ошибки сети и 404 (бэкенд ещё не готов) — молча, повторим при следующем изменении
    saveSettings(snapshot()).catch(() => {})
  }, 600)
}

function commit(animate = false): void {
  edits++
  applyTheme(animate)
  saveLocal()
  schedulePush()
}

// ---- действия ----

export function setTheme(id: ThemeId): void {
  if (appearance.theme === id) return
  appearance.theme = id
  commit(true)
}

export function setCustomColor(key: keyof BaseColors, hex: string): void {
  if (appearance.custom[key] === hex) return
  appearance.custom[key] = hex
  if (appearance.theme === 'custom') commit(false)
  else {
    edits++
    saveLocal()
    schedulePush()
  }
}

/** «Сбросить»: вернуться к «Бумаге», кастомные цвета — к цветам «Бумаги». */
export function resetTheme(): void {
  appearance.custom = { ...PAPER_BASE }
  appearance.theme = 'paper'
  commit(true)
}

/** При первом выборе «Кастомной» начинаем с цветов текущей темы, если кастомная ещё не настраивалась. */
export function startCustomFrom(theme: ThemeId): void {
  if (theme === 'custom') return
  const cur = appearance.custom
  const untouched = (Object.keys(PAPER_BASE) as (keyof BaseColors)[]).every((k) => cur[k] === PAPER_BASE[k])
  if (untouched) appearance.custom = { ...baseFor(theme, cur) }
}

export function setSoundKind(kind: SoundKind): void {
  if (appearance.sound.kind === kind) return
  appearance.sound.kind = kind
  edits++
  saveLocal()
  schedulePush()
}

export function setVolume(v: number): void {
  appearance.sound.volume = Math.min(1, Math.max(0, v))
  edits++
  saveLocal()
  schedulePush()
}

// ---- синхронизация с аккаунтом ----

let syncGen = 0

async function syncAfterLogin(username: string): Promise<void> {
  const gen = ++syncGen
  const startEdits = edits
  let server: unknown
  try {
    server = await fetchSettings()
  } catch {
    return // 404/сеть/401 — работаем локально
  }
  if (gen !== syncGen || auth.user?.username !== username) return
  // пока ждали ответ, пользователь что-то поменял — его свежий выбор главнее
  if (edits !== startEdits) {
    saveSettings(snapshot()).catch(() => {})
    return
  }
  const { settings, push } = mergeOnLogin(server, snapshot())
  if (push) {
    saveSettings(settings).catch(() => {})
    return
  }
  appearance.theme = settings.theme
  appearance.custom = settings.custom
  appearance.sound = settings.sound
  applyTheme(true)
  saveLocal()
}

let started = false

/** Вызвать один раз до монтирования приложения: применить тему и следить за входом/выходом. */
export function initAppearance(): void {
  applyTheme(false)
  if (started) return
  started = true
  $effect.root(() => {
    $effect(() => {
      const name = auth.user?.username ?? null
      untrack(() => {
        if (name) void syncAfterLogin(name)
        else {
          syncGen++
          if (pushTimer) clearTimeout(pushTimer)
          pushTimer = null
        }
      })
    })
  })
}
