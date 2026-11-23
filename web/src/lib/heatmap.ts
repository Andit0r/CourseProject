// Тепловая карта ошибок на клавиатуре: чистая логика без Svelte и DOM.
import { LAYOUTS, type KeyDef, type LayoutId } from './layouts'
import { keyStats, pluralRu, type Keystroke } from './metrics'

export type Hand = 'left' | 'right'

export interface HeatCell {
  key: KeyDef
  /** Подпись на клавише. */
  label: string
  /** Число промахов по клавише (все символы, которые на ней набираются, в обоих слоях). */
  misses: number
  /** Доля цвета ошибки (0 — нейтральная клавиша, до MAX_LEVEL). */
  level: number
}

export interface Heatmap {
  /** Клавиши раскладки по рядам (без Shift, пробела и Enter). */
  rows: HeatCell[][]
  /** Клавиши с ошибками по убыванию числа промахов. */
  ranked: HeatCell[]
  /** Сумма промахов по клавишам карты. */
  mappedMisses: number
  /** Промахи по символам, которых нет на клавиатуре раскладки (типографика и т. п.). */
  unmappedMisses: number
}

/** Заливка клавиши с одной ошибкой не меньше этого, чтобы она была видна. */
export const MIN_LEVEL = 0.2
/** Заливка самой проблемной клавиши (не 100%, чтобы остаться читаемой). */
export const MAX_LEVEL = 0.9
/** Нормировка не делится на значение меньше этого: единичная ошибка не должна выглядеть катастрофой. */
export const MIN_SCALE = 3

/** Доля цвета ошибки для клавиши: 0 без промахов, иначе от MIN_LEVEL до MAX_LEVEL по отношению к максимуму. */
export function heatLevel(misses: number, max: number): number {
  if (!(misses > 0)) return 0
  const ratio = Math.min(1, misses / Math.max(max, MIN_SCALE))
  return MIN_LEVEL + (MAX_LEVEL - MIN_LEVEL) * ratio
}

/** Строит карту по нажатиям забега. Клавиши без определения в раскладке пропускаются. */
export function buildHeatmap(keys: Keystroke[], layoutId: LayoutId): Heatmap {
  const layout = LAYOUTS[layoutId]
  const byId = new Map<string, number>()
  let unmappedMisses = 0
  for (const s of keyStats(keys, Number.MAX_SAFE_INTEGER)) {
    if (s.misses <= 0) continue
    const hit = layout.lookup.get(s.key)
    if (!hit || hit.key.service || hit.key.id === 'space') unmappedMisses += s.misses
    else byId.set(hit.key.id, (byId.get(hit.key.id) ?? 0) + s.misses)
  }
  const max = Math.max(0, ...byId.values())
  const rows = layout.rows
    .map((row) => row.filter((k) => !k.service && k.id !== 'space'))
    .filter((row) => row.length > 0)
    .map((row) =>
      row.map((key): HeatCell => {
        const misses = byId.get(key.id) ?? 0
        return { key, label: key.label, misses, level: heatLevel(misses, max) }
      }),
    )
  const ranked = rows
    .flat()
    .filter((c) => c.misses > 0)
    .sort((a, b) => b.misses - a.misses) // Array.sort стабилен: при равенстве — порядок на клавиатуре
  let mappedMisses = 0
  for (const c of ranked) mappedMisses += c.misses
  return { rows, ranked, mappedMisses, unmappedMisses }
}

/** Кавычки-ёлочки вокруг клавиши. */
export function keyName(c: HeatCell): string {
  return `«${c.key.base}»`
}

/** «ы: 4 ошибки» — для title/aria-label и таблицы для скринридера. */
export function missLabel(c: HeatCell): string {
  return `${c.key.base}: ${c.misses} ${pluralRu(c.misses, ['ошибка', 'ошибки', 'ошибок'])}`
}

export function handOf(key: KeyDef): Hand | null {
  if (key.finger === 'thumb') return null
  return key.finger.startsWith('l') ? 'left' : 'right'
}

const ROW_NAMES = ['цифровой ряд', 'верхний ряд', 'средний ряд', 'нижний ряд']

/** Ряд клавиши по её id вида «r-c»; для служебных клавиш — null. */
export function rowOf(key: KeyDef): number | null {
  const m = /^(\d)-\d+$/.exec(key.id)
  return m ? Number(m[1]) : null
}

/** «правая рука, верхний ряд» — если все клавиши на одной руке и/или в одном ряду; иначе null. */
export function placeOf(cells: HeatCell[]): string | null {
  if (cells.length === 0) return null
  const hands = new Set(cells.map((c) => handOf(c.key)))
  const rows = new Set(cells.map((c) => rowOf(c.key)))
  const parts: string[] = []
  const hand = hands.size === 1 ? [...hands][0] : null
  const row = rows.size === 1 ? [...rows][0] : null
  if (hand) parts.push(hand === 'left' ? 'левая рука' : 'правая рука')
  if (row !== null && ROW_NAMES[row]) parts.push(ROW_NAMES[row])
  return parts.length ? parts.join(', ') : null
}

/** Склейка «а», «б» и «в». */
export function joinRu(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} и ${items[items.length - 1]}`
}

/** Текстовая сводка по самым проблемным клавишам (топ-N). */
export function summarize(map: Heatmap, topN = 3): string {
  if (map.mappedMisses === 0) {
    return map.unmappedMisses > 0 ? 'Ошибки пришлись на символы, которых нет на клавиатуре.' : 'Ошибок не было — так держать'
  }
  if (map.mappedMisses === 1 && map.unmappedMisses === 0) return `Единственная ошибка: ${keyName(map.ranked[0])}.`
  const top = map.ranked.slice(0, topN)
  const place = placeOf(top)
  const base = `Чаще всего промахи на ${joinRu(top.map(keyName))}`
  return place ? `${base} — это ${place}.` : `${base}.`
}
