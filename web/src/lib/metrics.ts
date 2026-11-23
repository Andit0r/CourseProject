// Чистые функции подсчёта метрик набора. Без зависимостей от Svelte и DOM.

/** Одно нажатие символьной клавиши (Backspace сюда не попадает). */
export interface Keystroke {
  /** Время от старта забега в мс (паузы исключены). */
  t: number
  /** Совпал ли введённый символ с ожидаемым. */
  ok: boolean
  /** Ожидаемый символ эталона в этой позиции (нужен для статистики по клавишам). */
  ch?: string
}

/** Статистика по одной клавише: верные и ошибочные нажатия. */
export interface KeyStat {
  key: string
  hits: number
  misses: number
}

/**
 * Статистика по клавишам: группировка по ожидаемому символу эталона в нижнем регистре.
 * hits — верно набранные символы, misses — ошибочные. Пробел, перевод строки и нажатия без `ch` пропускаются.
 * Сортировка: по числу нажатий (убыв.), затем по символу; не больше `limit` записей.
 */
export function keyStats(keys: Keystroke[], limit = 100): KeyStat[] {
  const map = new Map<string, KeyStat>()
  for (const k of keys) {
    // Пробельные символы (пробел, перевод строки в коде) в статистику клавиш не идут.
    if (!k.ch || /^\s$/.test(k.ch)) continue
    const key = k.ch.toLowerCase()
    let s = map.get(key)
    if (!s) map.set(key, (s = { key, hits: 0, misses: 0 }))
    if (k.ok) s.hits++
    else s.misses++
  }
  return [...map.values()]
    .sort((a, b) => b.hits + b.misses - (a.hits + a.misses) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .slice(0, Math.max(0, limit))
}

export interface SecondSample {
  /** Номер секунды, начиная с 1 (конец интервала). */
  second: number
  /** Сглаженная скорость, слов в минуту (÷5). */
  wpm: number
  /** Сколько ошибочных нажатий пришлось на эту секунду. */
  errors: number
}

export interface RunSummary {
  wpm: number
  cpm: number
  accuracy: number
  errors: number
  consistency: number
  durationMs: number
  series: SecondSample[]
}

/** Знаков в минуту. */
export function cpm(correctChars: number, elapsedMs: number): number {
  if (elapsedMs <= 0 || correctChars <= 0) return 0
  return (correctChars * 60000) / elapsedMs
}

/** Слов в минуту: стандартное слово = 5 знаков. */
export function wpm(correctChars: number, elapsedMs: number): number {
  return cpm(correctChars, elapsedMs) / 5
}

/** Точность в процентах: доля верных нажатий среди всех символьных нажатий. */
export function accuracy(correctKeystrokes: number, totalKeystrokes: number): number {
  if (totalKeystrokes <= 0) return 100
  return (Math.max(0, correctKeystrokes) / totalKeystrokes) * 100
}

/** Сколько позиций введённой строки совпадает с эталоном. */
export function countCorrectChars(target: string, input: string): number {
  let n = 0
  const len = Math.min(target.length, input.length)
  for (let i = 0; i < len; i++) if (target[i] === input[i]) n++
  return n
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((a, b) => a + b, 0) / values.length
}

export function stdDev(values: number[]): number {
  if (values.length < 2) return 0
  const m = mean(values)
  return Math.sqrt(values.reduce((a, v) => a + (v - m) ** 2, 0) / values.length)
}

/**
 * Ровность темпа, 0–100 %: 100 × (1 − коэффициент вариации), с обрезкой в [0, 100].
 * Считается по сглаженной посекундной скорости.
 */
export function consistency(values: number[]): number {
  if (values.length < 2) return 100
  const m = mean(values)
  if (m <= 0) return 0
  const cv = stdDev(values) / m
  return Math.min(100, Math.max(0, (1 - cv) * 100))
}

/**
 * Посекундный ряд скорости. Для каждой секунды берётся скользящее окно
 * `window` секунд (в начале — сколько есть), скорость считается по верным нажатиям.
 * Последний неполный отрезок короче 0.5 с отбрасывается, длиннее — нормируется по длине.
 */
export function perSecondSeries(keys: Keystroke[], durationMs: number, window = 3): SecondSample[] {
  if (durationMs <= 0) return []
  const full = Math.floor(durationMs / 1000)
  const rest = durationMs - full * 1000
  const buckets = full + (rest >= 500 ? 1 : 0)
  if (buckets === 0) return []
  const okCount = new Array<number>(buckets).fill(0)
  const errCount = new Array<number>(buckets).fill(0)
  const width = new Array<number>(buckets).fill(1)
  if (buckets > full) width[buckets - 1] = rest / 1000

  for (const k of keys) {
    const i = Math.min(buckets - 1, Math.max(0, Math.floor(k.t / 1000)))
    if (k.ok) okCount[i]++
    else errCount[i]++
  }

  const out: SecondSample[] = []
  for (let i = 0; i < buckets; i++) {
    const from = Math.max(0, i - window + 1)
    let chars = 0
    let secs = 0
    for (let j = from; j <= i; j++) {
      chars += okCount[j]
      secs += width[j]
    }
    out.push({
      second: i + 1,
      wpm: secs > 0 ? (chars * 60) / secs / 5 : 0,
      errors: errCount[i],
    })
  }
  return out
}

/** Сводка по завершённому забегу. */
export function summarize(
  target: string,
  input: string,
  keys: Keystroke[],
  durationMs: number,
  /** Символы, вписанные без нажатий (автоотступ в режиме «Код»), — не идут в скорость. */
  skipped = 0,
): RunSummary {
  const correct = Math.max(0, countCorrectChars(target, input) - skipped)
  const okKeys = keys.filter((k) => k.ok).length
  const series = perSecondSeries(keys, durationMs)
  return {
    wpm: wpm(correct, durationMs),
    cpm: cpm(correct, durationMs),
    accuracy: accuracy(okKeys, keys.length),
    errors: keys.length - okKeys,
    consistency: consistency(series.map((s) => s.wpm)),
    durationMs,
    series,
  }
}

/** Русское склонение: plural(2, ['ошибка','ошибки','ошибок']) → 'ошибки'. */
export function pluralRu(n: number, forms: [string, string, string]): string {
  const a = Math.abs(Math.trunc(n)) % 100
  const b = a % 10
  if (a > 10 && a < 20) return forms[2]
  if (b > 1 && b < 5) return forms[1]
  if (b === 1) return forms[0]
  return forms[2]
}
