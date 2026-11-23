import { describe, expect, it } from 'vitest'
import { TypingSession } from './typing.svelte'
import { hintFor, LAYOUTS } from './layouts'
import {
  QUOTE_LEN_RANGE,
  formatSource,
  normalizeCode,
  normalizeQuote,
  pickItem,
  pickQuote,
  quoteLenOf,
  specialChars,
  type TextItem,
} from './quotes'
import { makeWeakText, pickWeighted, weakLetters, wordWeight, wordWeights, type WeakKey } from './weakWords'
import { DEFAULT_PREFS, parsePrefs } from './settings.svelte'
import { keyStats } from './metrics'
import { buildResultPayload } from './results'
import ruQuotes from '../data/quotes/ru.json'
import enQuotes from '../data/quotes/en.json'
import csCode from '../data/code/cs.json'
import jsCode from '../data/code/js.json'
import sqlCode from '../data/code/sql.json'
import pyCode from '../data/code/py.json'

/** Детерминированный генератор (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** rnd, возвращающий заданные значения по кругу. */
function seq(...vals: number[]): () => number {
  let i = 0
  return () => vals[i++ % vals.length]
}

const q = (len: number, tag = 'x'): TextItem => ({ t: tag.repeat(len).slice(0, len), s: tag })

describe('цитаты: выбор по длине', () => {
  const items: TextItem[] = [q(40, 'a'), q(90, 'b'), q(100, 'c'), q(101, 'd'), q(250, 'e'), q(300, 'f'), q(301, 'g'), q(600, 'h')]

  it('границы длины: до 100, 101–300, 301–600', () => {
    expect(quoteLenOf('x'.repeat(100))).toBe('short')
    expect(quoteLenOf('x'.repeat(101))).toBe('medium')
    expect(quoteLenOf('x'.repeat(300))).toBe('medium')
    expect(quoteLenOf('x'.repeat(301))).toBe('long')
  })

  it.each(['short', 'medium', 'long'] as const)('%s: только цитаты своей длины', (len) => {
    const { min, max } = QUOTE_LEN_RANGE[len]
    const rnd = seeded(3)
    for (let i = 0; i < 50; i++) {
      const item = pickQuote(items, len, null, rnd)!
      expect(item.t.length).toBeGreaterThanOrEqual(min)
      expect(item.t.length).toBeLessThanOrEqual(max)
    }
  })

  it('не повторяет только что показанную цитату', () => {
    // rnd = 0 всегда берёт первую из подходящих — но первая и есть предыдущая
    const first = pickQuote(items, 'short', null, () => 0)!
    expect(first.t).toBe(items[0].t)
    for (let i = 0; i < 20; i++) {
      const next = pickQuote(items, 'short', first.t, seeded(i))!
      expect(next.t).not.toBe(first.t)
    }
    // цепочка из 200 выборов: соседние никогда не совпадают
    let prev: string | null = null
    const rnd = seeded(11)
    for (let i = 0; i < 200; i++) {
      const item: TextItem = pickQuote(items, 'medium', prev, rnd)!
      expect(item.t).not.toBe(prev)
      prev = item.t
    }
  })

  it('единственная подходящая цитата повторяется; пустая категория — берём из всех', () => {
    const one = [q(50, 'a'), q(500, 'b')]
    expect(pickQuote(one, 'short', one[0].t, seeded(1))!.t).toBe(one[0].t)
    expect(pickQuote(one, 'medium', null, () => 0.99)).not.toBeNull()
    expect(pickQuote([], 'short', null)).toBeNull()
  })

  it('rnd ≈ 1 не выходит за границы массива', () => {
    expect(pickItem(items, null, () => 0.9999999)).toBe(items[items.length - 1])
  })

  it('нормализация: тире, многоточие, кавычки — к символам клавиатуры', () => {
    expect(normalizeQuote('Да — нет…  «так»')).toBe('Да - нет... "так"')
    expect(formatSource('А. П. Чехов - Верочка.')).toBe('А. П. Чехов, Верочка')
  })

  it('все символы цитат (после нормализации) есть на клавиатуре своего языка', () => {
    for (const [lang, list] of [
      ['ru', ruQuotes],
      ['en', enQuotes],
    ] as const) {
      const chars = new Set<string>()
      for (const item of list as TextItem[]) for (const ch of normalizeQuote(item.t)) chars.add(ch)
      for (const ch of chars) expect(hintFor(lang, ch), `${lang}: «${ch}»`).not.toBeNull()
    }
  })

  it('в каждом языке есть цитаты всех трёх длин', () => {
    for (const list of [ruQuotes, enQuotes] as TextItem[][]) {
      const lens = new Set(list.map((item) => quoteLenOf(normalizeQuote(item.t))))
      expect([...lens].sort()).toEqual(['long', 'medium', 'short'])
    }
  })
})

describe('код: данные и клавиатура', () => {
  it('все символы сниппетов есть на клавиатуре «Код» (включая Enter)', () => {
    for (const list of [csCode, jsCode, sqlCode, pyCode] as TextItem[][]) {
      expect(list.length).toBeGreaterThan(0)
      for (const item of list) for (const ch of new Set(normalizeCode(item.t))) expect(hintFor('code', ch), `«${ch}»`).not.toBeNull()
    }
  })

  it('спецсимволы клавиатуры «Код»: нужная клавиша, Shift и палец', () => {
    const brace = hintFor('code', '{')!
    expect(brace.key.base).toBe('[')
    expect(brace.shiftKey?.id).toBe('lshift')
    expect(brace.finger).toBe('rp')
    expect(hintFor('code', '=')!.shiftKey).toBeNull()
    expect(hintFor('code', '+')!.key.base).toBe('=')
    expect(hintFor('code', '|')!.key.base).toBe('\\')
    expect(hintFor('code', '\n')!.key.id).toBe('enter')
    expect(hintFor('code', '"')!.shiftKey?.id).toBe('lshift')
    // в обычной английской раскладке Enter нет
    expect(LAYOUTS.en.lookup.has('\n')).toBe(false)
  })

  it('normalizeCode: табы → два пробела, без \\r и хвостовых пробелов', () => {
    expect(normalizeCode('\nif (a) {\r\n\tb();  \r\n}\n')).toBe('if (a) {\n  b();\n}')
  })

  it('specialChars: только спецсимволы, без повторов, в порядке появления', () => {
    expect(specialChars('if (a) {\n  b[0] = "x";\n}')).toEqual(['(', ')', '{', '[', ']', '=', '"', ';', '}'])
  })
})

describe('TypingSession: автоотступ в режиме «Код»', () => {
  const code = 'if (a) {\n    b();\n}'

  function typeAll(s: TypingSession, text: string, t0 = 0): number {
    let t = t0
    for (const ch of text) {
      s.handleKey(ch, t)
      t += 100
    }
    return t
  }

  it('после Enter ведущие пробелы вписываются сами и не считаются нажатиями', () => {
    const s = new TypingSession(code, { kind: 'code' })
    typeAll(s, 'if (a) {')
    expect(s.handleKey('\n', 800)).toBe('typed')
    expect(s.input).toBe('if (a) {\n    ')
    expect(s.nextChar).toBe('b')
    expect(s.keys).toHaveLength(9) // 8 символов + Enter, без 4 пробелов
    expect(s.autoCount).toBe(4)
    expect(s.errorCount).toBe(0)
    // верных набранных символов — 9, пробелы отступа не в счёт
    expect(s.correctChars).toBe(9)
  })

  it('забег заканчивается на последнем символе; скорость без автоотступа', () => {
    const s = new TypingSession(code, { kind: 'code' })
    typeAll(s, 'if (a) {\n')
    expect(typeAll(s, 'b();\n', 900)).toBe(1400)
    expect(s.input).toBe('if (a) {\n    b();\n')
    expect(s.handleKey('}', 6000)).toBe('finished')
    const r = s.summary()
    const typed = code.length - 4
    expect(r.accuracy).toBe(100)
    expect(r.cpm).toBeCloseTo((typed * 60000) / 6000)
    expect(s.keys).toHaveLength(typed)
  })

  it('Backspace стирает автоотступ вместе с переводом строки', () => {
    const s = new TypingSession(code, { kind: 'code' })
    typeAll(s, 'if (a) {\n')
    expect(s.handleKey('Backspace', 1000)).toBe('backspace')
    expect(s.input).toBe('if (a) {')
    expect(s.autoCount).toBe(0)
    s.handleKey('\n', 1100)
    expect(s.input).toBe('if (a) {\n    ')
  })

  it('неверное нажатие вместо Enter — ошибка, отступ не вписывается', () => {
    const s = new TypingSession(code, { kind: 'code' })
    typeAll(s, 'if (a) {')
    expect(s.handleKey('x', 800)).toBe('error')
    expect(s.input).toBe('if (a) {x')
    expect(s.autoCount).toBe(0)
  })

  it('пустые строки и вложенные отступы', () => {
    const s = new TypingSession('a\n\n  b\n    c', { kind: 'code' })
    typeAll(s, 'a\n')
    expect(s.input).toBe('a\n')
    typeAll(s, '\n')
    expect(s.input).toBe('a\n\n  ')
    typeAll(s, 'b\n')
    expect(s.input).toBe('a\n\n  b\n    ')
    expect(s.handleKey('c', 5000)).toBe('finished')
  })

  it('в других режимах Enter-символ не расставляет отступ', () => {
    const s = new TypingSession('a\n  b', { kind: 'quotes' })
    s.handleKey('a', 0)
    s.handleKey('\n', 100)
    expect(s.input).toBe('a\n')
  })

  it('перевод строки и пробел не попадают в статистику клавиш', () => {
    const stats = keyStats([
      { t: 0, ok: true, ch: '\n' },
      { t: 1, ok: true, ch: ' ' },
      { t: 2, ok: false, ch: '{' },
    ])
    expect(stats).toEqual([{ key: '{', hits: 0, misses: 1 }])
  })
})

describe('результат новых режимов', () => {
  const summary = { wpm: 40, cpm: 200, accuracy: 97, errors: 2, consistency: 80, durationMs: 12_400, series: [] }
  it('mode/language уходят как есть, длительность — фактическая', () => {
    expect(buildResultPayload({ kind: 'quotes' }, 'ru', summary, [])).toMatchObject({ mode: 'quotes', language: 'ru', durationSec: 12 })
    expect(buildResultPayload({ kind: 'code' }, 'cs', summary, [])).toMatchObject({ mode: 'code', language: 'cs' })
    expect(buildResultPayload({ kind: 'errors', count: 25 }, 'en', summary, [])).toMatchObject({ mode: 'errors', language: 'en' })
  })
})

describe('работа над ошибками: weakWords', () => {
  const wk = (key: string, missRate: number, misses = 3): WeakKey => ({ key, hits: 10, misses, missRate })

  it('оставляет только буквы алфавита языка, в нижнем регистре, с промахами', () => {
    const keys = [wk('ы', 0.4), wk(',', 0.9), wk('Щ', 0.3), wk('q', 0.5), wk('ъ', 0, 0), wk('ы', 0.1), wk('ab', 0.7)]
    expect(weakLetters(keys, 'ru').map((k) => k.key)).toEqual(['ы', 'щ'])
    expect(weakLetters(keys, 'en').map((k) => k.key)).toEqual(['q'])
    expect(weakLetters([], 'ru')).toEqual([])
  })

  it('вес слова — сумма missRate букв с повторами', () => {
    const rates = new Map([
      ['ы', 0.5],
      ['р', 0.25],
    ])
    expect(wordWeight('рыбы', rates)).toBeCloseTo(1.25)
    expect(wordWeight('дом', rates)).toBe(0)
  })

  it('слова без слабых букв получают в сумме ~10% веса', () => {
    const words = ['ыы', 'ы', 'дом', 'кот']
    const w = wordWeights(words, [wk('ы', 0.5)])
    const total = w.reduce((a, b) => a + b, 0)
    expect(w[0]).toBeCloseTo(1)
    expect(w[1]).toBeCloseTo(0.5)
    expect((w[2] + w[3]) / total).toBeCloseTo(0.1)
    // ни одной слабой буквы в словах — равные веса
    expect(wordWeights(['дом', 'кот'], [wk('ы', 0.5)])).toEqual([1, 1])
  })

  it('pickWeighted: выбор по накопленным весам и исключение предыдущего', () => {
    const w = [1, 2, 1]
    expect(pickWeighted(w, -1, () => 0)).toBe(0)
    expect(pickWeighted(w, -1, () => 0.3)).toBe(1) // 1.2 из 4
    expect(pickWeighted(w, -1, () => 0.9)).toBe(2)
    expect(pickWeighted(w, 1, () => 0.3)).toBe(0) // без 1: 0.6 из 2
    expect(pickWeighted(w, 1, () => 0.6)).toBe(2)
    expect(pickWeighted(w, 0, () => 0.9999999)).toBe(2)
  })

  it('makeWeakText: ровно count слов, без повторов подряд, чаще — слова со слабыми буквами', () => {
    const words = ['рыба', 'мыло', 'дом', 'кот', 'лес', 'сад', 'щука', 'шум', 'нос', 'чай']
    const weak = [wk('ы', 0.5), wk('щ', 0.3)]
    let withWeak = 0
    let total = 0
    for (let seed = 1; seed <= 30; seed++) {
      const out = makeWeakText(words, weak, 50, seeded(seed)).split(' ')
      expect(out).toHaveLength(50)
      for (let i = 1; i < out.length; i++) expect(out[i]).not.toBe(out[i - 1])
      for (const w of out) {
        expect(words).toContain(w)
        total++
        if (/[ыщ]/.test(w)) withWeak++
      }
    }
    // слабые буквы есть в 3 словах из 10, но таких слов в тексте ~90%
    expect(withWeak / total).toBeGreaterThan(0.8)
  })

  it('makeWeakText с мок-rnd детерминирован; константный rnd не даёт повтора подряд', () => {
    const words = ['ыы', 'ы', 'дом']
    const weak = [wk('ы', 0.5)]
    expect(makeWeakText(words, weak, 4, seq(0, 0, 0, 0))).toBe('ыы ы ыы ы')
    expect(makeWeakText(words, weak, 3, seeded(5))).toBe(makeWeakText(words, weak, 3, seeded(5)))
    expect(makeWeakText([], weak, 3)).toBe('')
    expect(makeWeakText(['ы'], weak, 3, () => 0.5)).toBe('ы ы ы')
  })
})

describe('настройки режимов', () => {
  it('новые режимы и их параметры сохраняются', () => {
    const p = parsePrefs(JSON.stringify({ mode: 'code', codeLang: 'py', quoteLen: 'long' }))
    expect(p).toMatchObject({ mode: 'code', codeLang: 'py', quoteLen: 'long' })
    expect(parsePrefs(JSON.stringify({ mode: 'quotes' })).mode).toBe('quotes')
    expect(parsePrefs(JSON.stringify({ mode: 'errors' })).mode).toBe('errors')
  })

  it.each([
    ['race', 'mode'],
    ['QUOTES', 'mode'],
    [3, 'mode'],
    ['huge', 'quoteLen'],
    [null, 'quoteLen'],
    ['html', 'codeLang'],
    ['C#', 'codeLang'],
    [{}, 'codeLang'],
  ] as const)('мусор %j в %s → умолчание', (v, k) => {
    expect(parsePrefs(JSON.stringify({ [k]: v }))[k]).toBe(DEFAULT_PREFS[k])
  })

  it('не-объекты в хранилище → умолчания', () => {
    for (const raw of ['null', '[]', '42', '"code"', 'true', '{"mode":', '']) expect(parsePrefs(raw)).toEqual(DEFAULT_PREFS)
  })
})
