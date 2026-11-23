// Раскладки экранной клавиатуры и закрепление клавиш за пальцами.
import type { Lang } from './texts'

export type Finger = 'lp' | 'lr' | 'lm' | 'li' | 'ri' | 'rm' | 'rr' | 'rp' | 'thumb'

export const FINGER_NAMES: Record<Finger, string> = {
  lp: 'левый мизинец',
  lr: 'левый безымянный',
  lm: 'левый средний',
  li: 'левый указательный',
  ri: 'правый указательный',
  rm: 'правый средний',
  rr: 'правый безымянный',
  rp: 'правый мизинец',
  thumb: 'большой палец',
}

export interface KeyDef {
  id: string
  /** Служебная клавиша (Shift, Enter): подпись мельче и приглушённее. */
  service?: boolean
  /** Символ без Shift. */
  base: string
  /** Символ с Shift. */
  shift: string
  label: string
  finger: Finger
  /** Ширина в долях стандартной клавиши. */
  w?: number
}

// Пальцы по колонкам для каждого ряда (стандартная схема слепой печати).
const NUM_F: Finger[] = ['lp', 'lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp']
const TOP_F: Finger[] = ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp', 'rp']
const HOME_F: Finger[] = ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp']
const BOT_F: Finger[] = ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp']

type RowSpec = { base: string; shift: string }

/** Раскладка экранной клавиатуры: язык текста или 'code' (английская QWERTY + Enter для режима «Код»). */
export type LayoutId = Lang | 'code'

const SPECS: Record<Lang, RowSpec[]> = {
  ru: [
    { base: 'ё1234567890-', shift: 'Ё!"№;%:?*()_' },
    { base: 'йцукенгшщзхъ', shift: 'ЙЦУКЕНГШЩЗХЪ' },
    { base: 'фывапролджэ', shift: 'ФЫВАПРОЛДЖЭ' },
    { base: 'ячсмитьбю.', shift: 'ЯЧСМИТЬБЮ,' },
  ],
  en: [
    { base: '`1234567890-=', shift: '~!@#$%^&*()_+' },
    { base: 'qwertyuiop[]\\', shift: 'QWERTYUIOP{}|' },
    { base: "asdfghjkl;'", shift: 'ASDFGHJKL:"' },
    { base: 'zxcvbnm,./', shift: 'ZXCVBNM<>?' },
  ],
}

const ROW_FINGERS = [NUM_F, TOP_F, HOME_F, BOT_F]

export interface Layout {
  rows: KeyDef[][]
  /** Символ → клавиша и нужен ли Shift. */
  lookup: Map<string, { key: KeyDef; shift: boolean }>
}

function build(id: LayoutId): Layout {
  const lookup = new Map<string, { key: KeyDef; shift: boolean }>()
  const rows: KeyDef[][] = SPECS[id === 'code' ? 'en' : id].map((spec, r) => {
    const base = [...spec.base]
    const shift = [...spec.shift]
    return base.map((ch, c) => {
      const key: KeyDef = {
        id: `${r}-${c}`,
        base: ch,
        shift: shift[c],
        label: ch.toUpperCase(),
        finger: ROW_FINGERS[r][c],
      }
      lookup.set(ch, { key, shift: false })
      if (!lookup.has(shift[c])) lookup.set(shift[c], { key, shift: true })
      return key
    })
  })
  const lshift: KeyDef = { id: 'lshift', base: '', shift: '', label: 'Shift', finger: 'lp', w: 1.6, service: true }
  const rshift: KeyDef = { id: 'rshift', base: '', shift: '', label: 'Shift', finger: 'rp', w: 1.6, service: true }
  if (id === 'code') {
    // В коде перевод строки набирается клавишей Enter.
    const enter: KeyDef = { id: 'enter', base: '\n', shift: '\n', label: 'Enter', finger: 'rp', w: 1.9, service: true }
    rows[2] = [...rows[2], enter]
    lookup.set('\n', { key: enter, shift: false })
  }
  rows[3] = [lshift, ...rows[3], rshift]
  const space: KeyDef = { id: 'space', base: ' ', shift: ' ', label: '', finger: 'thumb', w: 6 }
  rows.push([space])
  lookup.set(' ', { key: space, shift: false })
  return { rows, lookup }
}

export const LAYOUTS: Record<LayoutId, Layout> = { ru: build('ru'), en: build('en'), code: build('code') }

export interface KeyHint {
  key: KeyDef
  /** Клавиша Shift, если нужна (на противоположной руке). */
  shiftKey: KeyDef | null
  finger: Finger
}

/** Какую клавишу и каким пальцем нажимать для символа. */
export function hintFor(lang: LayoutId, ch: string | null): KeyHint | null {
  if (ch === null) return null
  const layout = LAYOUTS[lang]
  const hit = layout.lookup.get(ch)
  if (!hit) return null
  let shiftKey: KeyDef | null = null
  if (hit.shift) {
    const leftHand = hit.key.finger.startsWith('l')
    const id = leftHand ? 'rshift' : 'lshift'
    shiftKey = layout.rows[3].find((k) => k.id === id) ?? null
  }
  return { key: hit.key, shiftKey, finger: hit.key.finger }
}

/** Похоже ли, что включена не та раскладка (ожидали кириллицу, пришла латиница и наоборот). */
export function wrongLayout(lang: Lang, expected: string | null, typed: string): boolean {
  if (!expected || expected === typed) return false
  const cyr = /[а-яё]/i
  const lat = /[a-z]/i
  if (lang === 'ru') return cyr.test(expected) && lat.test(typed)
  return lat.test(expected) && cyr.test(typed)
}
