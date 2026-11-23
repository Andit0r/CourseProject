import { describe, expect, it } from 'vitest'
import {
  accuracy,
  consistency,
  countCorrectChars,
  cpm,
  perSecondSeries,
  pluralRu,
  summarize,
  wpm,
  type Keystroke,
} from './metrics'

describe('cpm / wpm', () => {
  it('считает знаки в минуту', () => {
    expect(cpm(300, 60_000)).toBe(300)
    expect(cpm(150, 30_000)).toBe(300)
  })
  it('WPM = зн/мин ÷ 5', () => {
    expect(wpm(250, 60_000)).toBe(50)
  })
  it('нулевое время или ноль знаков → 0, без деления на ноль', () => {
    expect(cpm(10, 0)).toBe(0)
    expect(cpm(0, 1000)).toBe(0)
    expect(wpm(10, -5)).toBe(0)
  })
})

describe('accuracy', () => {
  it('доля верных нажатий в процентах', () => {
    expect(accuracy(97, 100)).toBe(97)
    expect(accuracy(1, 4)).toBe(25)
  })
  it('без нажатий — 100%', () => {
    expect(accuracy(0, 0)).toBe(100)
  })
})

describe('countCorrectChars', () => {
  it('сравнивает позиционно', () => {
    expect(countCorrectChars('привет', 'прЕвет')).toBe(5)
    expect(countCorrectChars('abc', 'ab')).toBe(2)
    expect(countCorrectChars('ab', 'abcd')).toBe(2)
  })
})

describe('consistency', () => {
  it('ровный темп → 100%', () => {
    expect(consistency([60, 60, 60, 60])).toBe(100)
  })
  it('рваный темп ниже ровного', () => {
    expect(consistency([20, 100, 20, 100])).toBeLessThan(consistency([55, 65, 55, 65]))
  })
  it('обрезается в [0, 100]', () => {
    expect(consistency([0, 0, 0, 300])).toBe(0)
    expect(consistency([])).toBe(100)
  })
})

describe('perSecondSeries', () => {
  const evenly = (n: number, everyMs: number, ok = true): Keystroke[] =>
    Array.from({ length: n }, (_, i) => ({ t: i * everyMs, ok }))

  it('5 знаков в секунду ≈ 60 WPM в каждой точке', () => {
    const s = perSecondSeries(evenly(50, 200), 10_000)
    expect(s).toHaveLength(10)
    for (const p of s) expect(p.wpm).toBeCloseTo(60, 5)
  })
  it('считает ошибки по секундам', () => {
    const keys: Keystroke[] = [
      { t: 100, ok: true },
      { t: 1500, ok: false },
      { t: 1600, ok: false },
      { t: 2500, ok: true },
    ]
    const s = perSecondSeries(keys, 3000)
    expect(s.map((p) => p.errors)).toEqual([0, 2, 0])
  })
  it('короткий хвост < 0.5 с отбрасывается, длинный нормируется', () => {
    expect(perSecondSeries(evenly(10, 200), 2_300)).toHaveLength(2)
    const s = perSecondSeries(evenly(13, 200), 2_600, 1)
    expect(s).toHaveLength(3)
    // последний отрезок 0.6 с, в нём 3 знака → 3/0.6*60/5 = 60
    expect(s[2].wpm).toBeCloseTo(60, 5)
  })
  it('пустой забег', () => {
    expect(perSecondSeries([], 0)).toEqual([])
  })
})

describe('summarize', () => {
  it('собирает итог забега', () => {
    const target = 'аб вг'
    const input = 'аб вх'
    const keys: Keystroke[] = [
      { t: 0, ok: true },
      { t: 200, ok: true },
      { t: 400, ok: true },
      { t: 600, ok: true },
      { t: 800, ok: false },
    ]
    const r = summarize(target, input, keys, 60_000)
    expect(r.cpm).toBe(4)
    expect(r.wpm).toBeCloseTo(0.8)
    expect(r.accuracy).toBe(80)
    expect(r.errors).toBe(1)
    expect(r.series).toHaveLength(60)
  })
})

describe('pluralRu', () => {
  const f: [string, string, string] = ['ошибка', 'ошибки', 'ошибок']
  it.each([
    [0, 'ошибок'],
    [1, 'ошибка'],
    [2, 'ошибки'],
    [5, 'ошибок'],
    [11, 'ошибок'],
    [14, 'ошибок'],
    [21, 'ошибка'],
    [22, 'ошибки'],
    [111, 'ошибок'],
  ])('%i → %s', (n, w) => expect(pluralRu(n, f)).toBe(w))
})
