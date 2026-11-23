import { describe, expect, it } from 'vitest'
import { buildHeatmap, handOf, heatLevel, joinRu, MAX_LEVEL, MIN_LEVEL, missLabel, placeOf, summarize } from './heatmap'
import { LAYOUTS } from './layouts'
import type { Keystroke } from './metrics'

let t = 0
const miss = (ch: string, n = 1): Keystroke[] => Array.from({ length: n }, () => ({ t: t++, ok: false, ch }))
const hit = (ch: string, n = 1): Keystroke[] => Array.from({ length: n }, () => ({ t: t++, ok: true, ch }))

describe('heatLevel', () => {
  it('без промахов — нейтрально', () => {
    expect(heatLevel(0, 5)).toBe(0)
    expect(heatLevel(-1, 5)).toBe(0)
  })
  it('одна ошибка заметна, но не максимум', () => {
    const l = heatLevel(1, 1)
    expect(l).toBeGreaterThanOrEqual(MIN_LEVEL)
    expect(l).toBeLessThan(MAX_LEVEL)
  })
  it('максимум у самой проблемной клавиши и монотонность', () => {
    expect(heatLevel(10, 10)).toBeCloseTo(MAX_LEVEL)
    expect(heatLevel(5, 10)).toBeLessThan(heatLevel(10, 10))
    expect(heatLevel(2, 10)).toBeLessThan(heatLevel(5, 10))
  })
})

describe('buildHeatmap', () => {
  it('считает промахи по клавишам без учёта регистра и слоёв', () => {
    const m = buildHeatmap([...miss('Ы', 2), ...miss('ы'), ...hit('ы', 5), ...miss('щ')], 'ru')
    expect(m.ranked.map((c) => [c.key.base, c.misses])).toEqual([
      ['ы', 3],
      ['щ', 1],
    ])
    expect(m.mappedMisses).toBe(4)
    expect(m.rows.flat().find((c) => c.key.base === 'ф')!.level).toBe(0)
  })
  it('символы Shift-слоя идут на основную клавишу', () => {
    const m = buildHeatmap([...miss('{', 2), ...miss('[')], 'code')
    expect(m.ranked).toHaveLength(1)
    expect(m.ranked[0].key.base).toBe('[')
    expect(m.ranked[0].misses).toBe(3)
  })
  it('символы вне раскладки, пробелы и переводы строк пропускаются', () => {
    const m = buildHeatmap([...miss('—', 2), ...miss(' '), ...miss('\n'), ...miss('a')], 'en')
    expect(m.mappedMisses).toBe(1)
    expect(m.unmappedMisses).toBe(2)
  })
  it('без служебных клавиш и пробела', () => {
    const m = buildHeatmap([], 'code')
    expect(m.rows).toHaveLength(4)
    expect(m.rows.flat().some((c) => c.key.service || c.key.id === 'space')).toBe(false)
  })
  it('без ошибок нет клавиш с уровнем', () => {
    const m = buildHeatmap(hit('a', 3), 'en')
    expect(m.ranked).toHaveLength(0)
    expect(m.rows.flat().every((c) => c.level === 0)).toBe(true)
  })
})

describe('hand / row', () => {
  const cells = (chars: string, layout: 'ru' | 'en' = 'ru') =>
    buildHeatmap(
      [...chars].flatMap((c) => miss(c)),
      layout,
    ).ranked
  it('handOf', () => {
    expect(handOf(LAYOUTS.ru.lookup.get('ы')!.key)).toBe('left')
    expect(handOf(LAYOUTS.ru.lookup.get('щ')!.key)).toBe('right')
  })
  it('правая рука, верхний ряд', () => {
    expect(placeOf(cells('ъщх'))).toBe('правая рука, верхний ряд')
  })
  it('одна рука, разные ряды — только рука', () => {
    expect(placeOf(cells('фй'))).toBe('левая рука')
  })
  it('один ряд, разные руки — только ряд', () => {
    expect(placeOf(cells('фо'))).toBe('средний ряд')
  })
  it('разные руки и ряды — null', () => {
    expect(placeOf(cells('фщ'))).toBeNull()
    expect(placeOf([])).toBeNull()
  })
})

describe('summarize / формулировки', () => {
  it('нет ошибок', () => {
    expect(summarize(buildHeatmap(hit('a', 4), 'en'))).toBe('Ошибок не было — так держать')
  })
  it('единственная ошибка', () => {
    expect(summarize(buildHeatmap(miss('ы'), 'ru'))).toBe('Единственная ошибка: «ы».')
  })
  it('топ-3 с рукой и рядом', () => {
    const keys = [...miss('ы', 4), ...miss('ъ', 3), ...miss('щ', 2), ...miss('ф')]
    // ы — левая рука, ъ/щ — правая: руки разные, ряды разные, фразы про руку нет
    expect(summarize(buildHeatmap(keys, 'ru'))).toBe('Чаще всего промахи на «ы», «ъ» и «щ».')
    const right = [...miss('ъ', 4), ...miss('щ', 3), ...miss('х', 2), ...miss('ф')]
    expect(summarize(buildHeatmap(right, 'ru'))).toBe('Чаще всего промахи на «ъ», «щ» и «х» — это правая рука, верхний ряд.')
  })
  it('одна клавиша с несколькими ошибками', () => {
    expect(summarize(buildHeatmap(miss('ы', 3), 'ru'))).toBe('Чаще всего промахи на «ы» — это левая рука, средний ряд.')
  })
  it('только символы вне раскладки', () => {
    expect(summarize(buildHeatmap(miss('—', 2), 'en'))).toMatch(/нет на клавиатуре/)
  })
  it('joinRu и склонение', () => {
    expect(joinRu(['а'])).toBe('а')
    expect(joinRu(['а', 'б'])).toBe('а и б')
    expect(joinRu(['а', 'б', 'в'])).toBe('а, б и в')
    const f = (n: number) => missLabel(buildHeatmap(miss('ы', n), 'ru').ranked[0])
    expect(f(1)).toBe('ы: 1 ошибка')
    expect(f(4)).toBe('ы: 4 ошибки')
    expect(f(5)).toBe('ы: 5 ошибок')
    expect(f(11)).toBe('ы: 11 ошибок')
  })
})
