import { describe, expect, it } from 'vitest'
import {
  checkContrast,
  contrast,
  deriveTokens,
  formatRatio,
  luminance,
  mix,
  normalizeHex,
  PAPER_TOKENS,
  PRESETS,
  schemeOf,
  tokensFor,
  TOKEN_NAMES,
} from './themeColors'

describe('normalizeHex', () => {
  it('принимает разные записи', () => {
    expect(normalizeHex('#ABCDEF')).toBe('#abcdef')
    expect(normalizeHex('abcdef')).toBe('#abcdef')
    expect(normalizeHex(' #fA0 ')).toBe('#ffaa00')
    expect(normalizeHex('f00')).toBe('#ff0000')
  })
  it('отбрасывает мусор', () => {
    for (const v of ['', '#', '#12', '#1234', '#12345g', 'red', 'rgb(0,0,0)', '#1234567', null, 5, {}]) {
      expect(normalizeHex(v)).toBeNull()
    }
  })
})

describe('яркость и контраст WCAG', () => {
  it('крайние значения', () => {
    expect(luminance('#000000')).toBe(0)
    expect(luminance('#ffffff')).toBeCloseTo(1, 6)
    expect(contrast('#000', '#fff')).toBeCloseTo(21, 6)
    expect(contrast('#777777', '#777777')).toBeCloseTo(1, 6)
  })
  it('симметричен и совпадает с эталонными значениями', () => {
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2)
    expect(contrast('#ffffff', '#767676')).toBeCloseTo(contrast('#767676', '#ffffff'), 10)
    expect(contrast('#0000ff', '#ffffff')).toBeCloseTo(8.59, 2)
  })
  it('схема по яркости фона', () => {
    expect(schemeOf('#f4f5f8')).toBe('light')
    expect(schemeOf('#18191d')).toBe('dark')
    expect(schemeOf('#000000')).toBe('dark')
    expect(schemeOf('#ffffff')).toBe('light')
  })
  it('formatRatio не округляет вверх через порог', () => {
    expect(formatRatio(4.48)).toBe('4,4')
    expect(formatRatio(21)).toBe('21,0')
  })
})

describe('mix (OKLab)', () => {
  it('концы отрезка дают исходные цвета', () => {
    expect(mix('#2443e6', '#d8392b', 0)).toBe('#2443e6')
    expect(mix('#2443e6', '#d8392b', 1)).toBe('#d8392b')
  })
  it('серое между чёрным и белым и монотонность', () => {
    const mid = mix('#000000', '#ffffff', 0.5)
    expect(mid[1]).toBe(mid[3])
    expect(luminance(mix('#000', '#fff', 0.3))).toBeLessThan(luminance(mix('#000', '#fff', 0.6)))
  })
  it('t вне диапазона обрезается', () => {
    expect(mix('#102030', '#ffffff', -1)).toBe('#102030')
    expect(mix('#102030', '#ffffff', 2)).toBe('#ffffff')
  })
})

describe('deriveTokens', () => {
  const hex = /^#[0-9a-f]{6}$/

  it('выдаёт все токены корректными hex', () => {
    const t = deriveTokens({ bg: '#123456', text: '#fedcba', accent: '#00ff00', error: '#ff0000' })
    for (const n of TOKEN_NAMES) expect(t[n]).toMatch(hex)
  })

  it('из «Бумаги» выводит токены, близкие к исходным', () => {
    const t = deriveTokens({ bg: PAPER_TOKENS.bg, text: PAPER_TOKENS.ink, accent: PAPER_TOKENS.accent, error: PAPER_TOKENS.error })
    for (const n of ['surface', 'sunken', 'muted', 'faint'] as const) {
      expect(contrast(t[n], PAPER_TOKENS[n])).toBeLessThan(1.15)
    }
  })

  it('светлая схема: поверхность светлее фона, углубление темнее, приглушённые тексты между текстом и фоном', () => {
    const b = { bg: '#e8f0f3', text: '#0f2630', accent: '#0b7285', error: '#c92a2a' }
    const t = deriveTokens(b)
    expect(luminance(t.surface)).toBeGreaterThan(luminance(t.bg))
    expect(luminance(t.sunken)).toBeLessThan(luminance(t.bg))
    expect(luminance(t.muted)).toBeGreaterThan(luminance(t.ink))
    expect(luminance(t.faint)).toBeGreaterThan(luminance(t.muted))
    expect(luminance(t.faint)).toBeLessThan(luminance(t.bg))
  })

  it('тёмная схема: поверхности светлее фона, текст на акценте читаем', () => {
    const t = deriveTokens({ bg: '#000000', text: '#ffffff', accent: '#ffd60a', error: '#ff5c5c' })
    expect(luminance(t.surface)).toBeGreaterThan(luminance(t.bg))
    expect(luminance(t.sunken)).toBeGreaterThan(luminance(t.bg))
    expect(luminance(t.surface)).toBeGreaterThan(luminance(t.sunken))
    expect(contrast(t['on-accent'], t.accent)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t['on-ink'], t.ink)).toBeGreaterThanOrEqual(4.5)
  })

  it('почти белый фон: поверхности всё равно отличаются от фона', () => {
    const t = deriveTokens({ bg: '#ffffff', text: '#111111', accent: '#2443e6', error: '#d8392b' })
    expect(t.surface).not.toBe(t.bg)
    expect(t.sunken).not.toBe(t.surface)
  })

  it('мусор вместо цветов не ломает вывод', () => {
    const t = deriveTokens({ bg: 'nope', text: '', accent: '#zzz', error: '??' })
    for (const n of TOKEN_NAMES) expect(t[n]).toMatch(hex)
  })
})

describe('готовые темы', () => {
  it('«Бумага» не меняется', () => {
    expect(tokensFor('paper', PRESETS[1].base)).toEqual(PAPER_TOKENS)
  })

  for (const p of PRESETS) {
    it(`${p.name}: контраст в норме`, () => {
      for (const c of checkContrast(p.base)) expect(c.ok, `${c.key} ${c.ratio}`).toBe(true)
      const t = tokensFor(p.id, p.base)
      expect(contrast(t.muted, t.bg)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.ink, t.surface)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t['on-accent'], t.accent)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t['on-ink'], t.ink)).toBeGreaterThanOrEqual(4.5)
    })
  }

  it('схемы: три светлые и три тёмные', () => {
    expect(PRESETS.map((p) => schemeOf(p.base.bg))).toEqual(['light', 'light', 'light', 'dark', 'dark', 'dark'])
  })
})

describe('checkContrast', () => {
  it('ловит плохой контраст', () => {
    const r = checkContrast({ bg: '#ffffff', text: '#cccccc', accent: '#ffee00', error: '#ff9999' })
    expect(r.map((c) => c.ok)).toEqual([false, false, false])
    expect(r[0].min).toBe(4.5)
    expect(r[1].min).toBe(3)
  })
})
