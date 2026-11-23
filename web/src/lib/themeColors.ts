// Цветовые темы: чистые функции без Svelte и DOM — разбор hex, яркость и контраст по WCAG,
// смешивание в OKLab и вывод всех токенов интерфейса из четырёх базовых цветов.

export interface BaseColors {
  bg: string
  text: string
  accent: string
  error: string
}

/** Все цветовые токены, которыми пользуются компоненты (имена CSS-переменных без префикса --color-). */
export interface ThemeTokens {
  bg: string
  surface: string
  sunken: string
  ink: string
  muted: string
  faint: string
  accent: string
  'accent-hover': string
  'accent-soft': string
  error: string
  /** Цвет текста/значков поверх заливки акцентом. */
  'on-accent': string
  /** Цвет текста поверх заливки цветом текста (тёмные кнопки, аватар, подсказки). */
  'on-ink': string
  /** Тусклая подложка ошибки. */
  'error-soft': string
}

export type Scheme = 'light' | 'dark'

export const TOKEN_NAMES: (keyof ThemeTokens)[] = [
  'bg',
  'surface',
  'sunken',
  'ink',
  'muted',
  'faint',
  'accent',
  'accent-hover',
  'accent-soft',
  'error',
  'on-accent',
  'on-ink',
  'error-soft',
]

// ---- hex ----

type RGB = [number, number, number]

/** Привести ввод к виду #rrggbb (нижний регистр). Принимает #rgb, rgb, #rrggbb, rrggbb. Иначе null. */
export function normalizeHex(input: unknown): string | null {
  if (typeof input !== 'string') return null
  let s = input.trim().toLowerCase()
  if (s.startsWith('#')) s = s.slice(1)
  if (/^[0-9a-f]{3}$/.test(s)) s = s.replace(/./g, (c) => c + c)
  if (!/^[0-9a-f]{6}$/.test(s)) return null
  return '#' + s
}

function hexToRgb(hex: string): RGB {
  const h = normalizeHex(hex)
  if (!h) throw new Error(`Некорректный цвет: ${hex}`)
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
}

function rgbToHex([r, g, b]: RGB): string {
  const c = (v: number) =>
    Math.round(Math.min(255, Math.max(0, v)))
      .toString(16)
      .padStart(2, '0')
  return '#' + c(r) + c(g) + c(b)
}

// ---- яркость и контраст (WCAG 2.x) ----

const toLinear = (v: number) => {
  const s = v / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
const fromLinear = (l: number) => {
  const s = l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055
  return s * 255
}

/** Относительная яркость по WCAG, 0 (чёрный) … 1 (белый). */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(toLinear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Контраст по WCAG, 1 … 21. Порядок аргументов не важен. */
export function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  const [hi, lo] = la > lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * Светлая или тёмная схема по яркости фона. Порог 0.179 — точка, где контраст с белым
 * и с чёрным одинаков: выше неё тёмный текст читается лучше светлого.
 */
export function schemeOf(bg: string): Scheme {
  return luminance(bg) > 0.179 ? 'light' : 'dark'
}

// ---- OKLab и смешивание ----

type Lab = [number, number, number]

function rgbToOklab(rgb: RGB): Lab {
  const [r, g, b] = rgb.map(toLinear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToRgb([L, A, B]: Lab): RGB {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  return [
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

/** Смесь двух цветов в OKLab: t = 0 → a, t = 1 → b (как color-mix(in oklab, a, b t*100%)). */
export function mix(a: string, b: string, t: number): string {
  const k = Math.min(1, Math.max(0, t))
  const la = rgbToOklab(hexToRgb(a))
  const lb = rgbToOklab(hexToRgb(b))
  return rgbToHex(oklabToRgb([la[0] + (lb[0] - la[0]) * k, la[1] + (lb[1] - la[1]) * k, la[2] + (lb[2] - la[2]) * k]))
}

/** Перцептивная светлота OKLab, 0 … 1. */
export function lightness(hex: string): number {
  return rgbToOklab(hexToRgb(hex))[0]
}

/** Сдвинуть цвет `from` в сторону `toward` на dL единиц светлоты OKLab (не дальше самого `toward`). */
export function shift(from: string, toward: string, dL: number): string {
  const span = Math.abs(lightness(toward) - lightness(from))
  return mix(from, toward, span < 1e-6 ? 0 : dL / span)
}

/** Цвет на отрезке from→toward со светлотой OKLab L (или сам toward, если до него ближе). */
function shiftTo(from: string, toward: string, L: number): string {
  return shift(from, toward, L - lightness(from))
}

/** Смесь текста с фоном, но не бледнее, чем нужно для контраста 4.5 с фоном. */
function readableMix(ink: string, bg: string, t: number): string {
  let k = t
  let c = mix(ink, bg, k)
  while (k > 0.12 && contrast(c, bg) < 4.5) {
    k -= 0.02
    c = mix(ink, bg, k)
  }
  return c
}

// ---- вывод токенов ----

const WHITE = '#ffffff'
const BLACK = '#000000'

/** Из двух кандидатов — тот, что контрастнее с фоном; `prefer`, если его контраста хватает (≥ 4.5). */
function readableOn(fill: string, prefer: string, other: string): string {
  if (contrast(prefer, fill) >= 4.5) return prefer
  return contrast(other, fill) > contrast(prefer, fill) ? other : prefer
}

/**
 * Все токены из четырёх цветов. Поверхности отличаются от фона только тоном (без линий и теней),
 * приглушённые тексты — смесь текста с фоном, подсветки — смесь акцента с поверхностью.
 */
export function deriveTokens(base: BaseColors): ThemeTokens {
  const bg = normalizeHex(base.bg) ?? WHITE
  const ink = normalizeHex(base.text) ?? BLACK
  const accent = normalizeHex(base.accent) ?? ink
  const error = normalizeHex(base.error) ?? accent
  const dark = schemeOf(bg) === 'dark'

  // Поверхности отличаются от фона на заданный шаг перцептивной светлоты — одинаково заметно
  // и на сером, и на чисто чёрном/белом фоне.
  let surface: string
  let sunken: string
  if (dark) {
    // на тёмном «выше» значит светлее: карточки и клавиши чуть светлее фона
    // у самого чёрного шаг светлоты OKLab почти не виден, поэтому есть нижняя граница
    surface = shiftTo(bg, ink, Math.max(lightness(bg) + 0.065, 0.24))
    sunken = shiftTo(bg, ink, Math.max(lightness(bg) + 0.035, 0.2))
  } else {
    surface = shift(bg, WHITE, 0.03)
    sunken = shift(bg, ink, 0.033)
    // фон почти белый — поднимать некуда, отделяем поверхности затемнением
    if (lightness(surface) - lightness(bg) < 0.012) {
      surface = shift(bg, ink, 0.02)
      sunken = shift(bg, ink, 0.05)
    }
  }

  const accentHover = dark ? mix(accent, WHITE, 0.14) : mix(accent, BLACK, 0.14)
  const accentSoft = mix(surface, accent, dark ? 0.24 : 0.13)

  return {
    bg,
    surface,
    sunken,
    ink,
    muted: readableMix(ink, bg, dark ? 0.36 : 0.4),
    faint: mix(ink, bg, dark ? 0.58 : 0.68),
    accent,
    'accent-hover': accentHover,
    'accent-soft': accentSoft,
    error,
    'on-accent': readableOn(accent, WHITE, dark ? bg : ink),
    'on-ink': readableOn(ink, bg, dark ? BLACK : WHITE),
    'error-soft': mix(surface, error, dark ? 0.22 : 0.12),
  }
}

// ---- проверка контраста ----

export interface ContrastCheck {
  key: 'text' | 'accent' | 'error'
  ratio: number
  min: number
  ok: boolean
}

export const CONTRAST_MIN = { text: 4.5, accent: 3, error: 3 } as const

export function checkContrast(base: BaseColors): ContrastCheck[] {
  return (['text', 'accent', 'error'] as const).map((key) => {
    const ratio = contrast(base[key], base.bg)
    return { key, ratio, min: CONTRAST_MIN[key], ok: ratio >= CONTRAST_MIN[key] }
  })
}

/** Контраст для показа: одна цифра после запятой, без округления вверх через порог (4.48 → 4.4). */
export function formatRatio(r: number): string {
  return (Math.floor(r * 10) / 10).toFixed(1).replace('.', ',')
}

// ---- готовые темы ----

export type PresetId = 'paper' | 'glacier' | 'keycaps' | 'ink' | 'dusk' | 'night'
export type ThemeId = PresetId | 'custom'

export interface Preset {
  id: PresetId
  name: string
  note: string
  base: BaseColors
  /** Точные значения токенов, если тема настроена вручную (иначе — вывод из base). */
  tokens?: Partial<ThemeTokens>
}

/** Тема «Бумага» — основная; её токены зафиксированы, чтобы вид не менялся. */
export const PAPER_TOKENS: ThemeTokens = {
  bg: '#f4f5f8',
  surface: '#ffffff',
  sunken: '#e9ebf0',
  ink: '#0e1730',
  muted: '#5f6780',
  faint: '#a2a9ba',
  accent: '#2443e6',
  'accent-hover': '#1a35c4',
  'accent-soft': '#e2e7fd',
  error: '#d8392b',
  'on-accent': '#ffffff',
  'on-ink': '#ffffff',
  'error-soft': '#fbe9e7',
}

export const PRESETS: Preset[] = [
  {
    id: 'paper',
    name: 'Бумага',
    note: 'Светлая, синий акцент',
    base: { bg: PAPER_TOKENS.bg, text: PAPER_TOKENS.ink, accent: PAPER_TOKENS.accent, error: PAPER_TOKENS.error },
    tokens: PAPER_TOKENS,
  },
  {
    id: 'glacier',
    name: 'Ледник',
    note: 'Холодная светлая',
    base: { bg: '#e8f0f3', text: '#0f2630', accent: '#0b7285', error: '#c92a2a' },
  },
  {
    id: 'keycaps',
    name: 'Кейкапы',
    note: 'Серая, янтарный акцент',
    base: { bg: '#dcdee2', text: '#1e2530', accent: '#946200', error: '#c0392b' },
    // клавиши и заливки — настоящий жёлтый, текст на нём тёмный
    tokens: { 'accent-soft': '#efe3bf' },
  },
  {
    id: 'ink',
    name: 'Чернила',
    note: 'Тёмная, синий акцент',
    base: { bg: '#18191d', text: '#e4e6eb', accent: '#6d8dff', error: '#ff6b5f' },
  },
  {
    id: 'dusk',
    name: 'Сумерки',
    note: 'Тёмно-синяя, мягкая',
    base: { bg: '#151d33', text: '#dbe2f3', accent: '#f2a65e', error: '#ff7b86' },
  },
  {
    id: 'night',
    name: 'Ночная смена',
    note: 'Чёрная, максимум контраста',
    base: { bg: '#000000', text: '#ffffff', accent: '#ffd60a', error: '#ff5c5c' },
  },
]

export const PAPER_BASE: BaseColors = PRESETS[0].base

export function presetById(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id)
}

/** Токены выбранной темы. */
export function tokensFor(theme: ThemeId, custom: BaseColors): ThemeTokens {
  if (theme === 'custom') return deriveTokens(custom)
  const p = presetById(theme) ?? PRESETS[0]
  return { ...deriveTokens(p.base), ...p.tokens }
}

/** Базовые цвета выбранной темы (для предпросмотра и проверки контраста). */
export function baseFor(theme: ThemeId, custom: BaseColors): BaseColors {
  if (theme === 'custom') return custom
  return (presetById(theme) ?? PRESETS[0]).base
}
