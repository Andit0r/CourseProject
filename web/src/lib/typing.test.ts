import { describe, expect, it } from 'vitest'
import { TypingSession, isPrintableKey } from './typing.svelte'
import { hintFor, wrongLayout } from './layouts'
import { makeText, makeWords } from './texts'
import { WORDS } from './words'
import {
  parsePrefs,
  DEFAULT_PREFS,
  isValidSeconds,
  isValidWords,
  SECONDS_PRESETS,
  WORDS_PRESETS,
} from './settings.svelte'

function typeAll(s: TypingSession, text: string, start = 0, step = 100): number {
  let t = start
  for (const ch of text) {
    s.handleKey(ch, t)
    t += step
  }
  return t
}

describe('isPrintableKey', () => {
  it('отличает символы от служебных клавиш', () => {
    expect(isPrintableKey('а')).toBe(true)
    expect(isPrintableKey(' ')).toBe(true)
    expect(isPrintableKey('Shift')).toBe(false)
    expect(isPrintableKey('Backspace')).toBe(false)
    expect(isPrintableKey('F5')).toBe(false)
  })
})

describe('TypingSession', () => {
  it('стартует с первого символа и считает верные/неверные', () => {
    const s = new TypingSession('кот', { kind: 'words', count: 1 })
    expect(s.status).toBe('idle')
    expect(s.handleKey('к', 1000)).toBe('typed')
    expect(s.status).toBe('running')
    expect(s.handleKey('а', 1100)).toBe('error')
    expect(s.wrongPositions.has(1)).toBe(true)
    expect(s.errorCount).toBe(1)
    expect(s.input).toBe('ка')
  })

  it('Backspace исправляет, но ошибка остаётся в счётчике', () => {
    const s = new TypingSession('кот', { kind: 'words', count: 1 })
    s.handleKey('к', 0)
    s.handleKey('а', 100)
    expect(s.handleKey('Backspace', 200)).toBe('backspace')
    expect(s.input).toBe('к')
    s.handleKey('о', 300)
    expect(s.wrongPositions.size).toBe(0)
    expect(s.errorCount).toBe(1)
    expect(s.liveAccuracy()).toBeCloseTo((2 / 3) * 100)
  })

  it('Backspace на пустом вводе игнорируется', () => {
    const s = new TypingSession('ab', { kind: 'words', count: 1 })
    expect(s.handleKey('Backspace', 0)).toBe('ignored')
    expect(s.status).toBe('idle')
  })

  it('служебные клавиши игнорируются и не запускают таймер', () => {
    const s = new TypingSession('ab', { kind: 'words', count: 1 })
    expect(s.handleKey('Shift', 0)).toBe('ignored')
    expect(s.status).toBe('idle')
  })

  it('режим «Слова» заканчивается на последнем символе', () => {
    const s = new TypingSession('да нет', { kind: 'words', count: 2 })
    typeAll(s, 'да не', 0)
    expect(s.wordsTyped).toBe(1)
    expect(s.handleKey('т', 5000)).toBe('finished')
    expect(s.status).toBe('finished')
    expect(s.wordsTyped).toBe(2)
    expect(s.elapsed(99999)).toBe(5000)
    expect(s.handleKey('x', 6000)).toBe('ignored')
    const r = s.summary()
    expect(r.accuracy).toBe(100)
    expect(r.cpm).toBeCloseTo((6 * 60000) / 5000)
  })

  it('режим «Время» заканчивается по таймеру ровно на лимите', () => {
    const s = new TypingSession('a'.repeat(1000), { kind: 'time', seconds: 15 })
    s.handleKey('a', 10_000)
    expect(s.tick(20_000)).toBe(false)
    expect(s.remaining(20_000)).toBe(5000)
    expect(s.tick(25_100)).toBe(true)
    expect(s.status).toBe('finished')
    expect(s.elapsed(30_000)).toBe(15_000)
  })

  it('нажатие после истечения времени завершает забег, а не печатает', () => {
    const s = new TypingSession('a'.repeat(100), { kind: 'time', seconds: 15 })
    s.handleKey('a', 0)
    expect(s.handleKey('a', 16_000)).toBe('finished')
    expect(s.input).toBe('a')
  })

  it('пауза не идёт в зачёт времени', () => {
    const s = new TypingSession('a'.repeat(100), { kind: 'time', seconds: 15 })
    s.handleKey('a', 0)
    s.pause(2000)
    expect(s.status).toBe('paused')
    expect(s.elapsed(9000)).toBe(2000)
    expect(s.tick(30_000)).toBe(false)
    s.handleKey('a', 10_000) // любая клавиша снимает паузу
    expect(s.status).toBe('running')
    expect(s.elapsed(11_000)).toBe(3000)
    s.togglePause(11_000)
    s.togglePause(12_000)
    expect(s.elapsed(13_000)).toBe(4000)
  })

  it('reset и extend', () => {
    const s = new TypingSession('ab', { kind: 'time', seconds: 15 })
    s.handleKey('a', 0)
    s.extend(' cd')
    expect(s.target).toBe('ab cd')
    s.reset('xy', { kind: 'words', count: 1 })
    expect(s.input).toBe('')
    expect(s.status).toBe('idle')
    expect(s.keys).toHaveLength(0)
    expect(s.nextChar).toBe('x')
  })

  it('сравнивает event.key как есть: заглавные и знаки различаются', () => {
    const s = new TypingSession('Да.', { kind: 'words', count: 1 })
    expect(s.handleKey('д', 0)).toBe('error')
    s.handleKey('Backspace', 10)
    expect(s.handleKey('Д', 20)).toBe('typed')
  })

  it('живой WPM не показывает выброс в первую секунду', () => {
    const s = new TypingSession('aaaaaaaaaa', { kind: 'words', count: 1 })
    s.handleKey('a', 0)
    s.handleKey('a', 100)
    expect(s.liveWpm(500)).toBe(0)
    expect(s.liveWpm(6000)).toBeCloseTo(4)
  })
})

describe('раскладки', () => {
  it('ЙЦУКЕН: р — правый указательный, без Shift', () => {
    const h = hintFor('ru', 'р')!
    expect(h.key.label).toBe('Р')
    expect(h.finger).toBe('ri')
    expect(h.shiftKey).toBeNull()
  })
  it('заглавная левой руки — правый Shift', () => {
    const h = hintFor('ru', 'Ф')!
    expect(h.finger).toBe('lp')
    expect(h.shiftKey?.id).toBe('rshift')
  })
  it('запятая в русской раскладке — Shift + точка', () => {
    const h = hintFor('ru', ',')!
    expect(h.key.base).toBe('.')
    expect(h.shiftKey?.id).toBe('lshift')
  })
  it('пробел — большой палец; неизвестный символ — нет подсказки', () => {
    expect(hintFor('en', ' ')!.finger).toBe('thumb')
    expect(hintFor('en', '€')).toBeNull()
    expect(hintFor('en', null)).toBeNull()
  })
  it('распознаёт не ту раскладку', () => {
    expect(wrongLayout('ru', 'р', 'h')).toBe(true)
    expect(wrongLayout('ru', 'р', 'о')).toBe(false)
    expect(wrongLayout('en', 'h', 'р')).toBe(true)
  })
})

describe('тексты', () => {
  it('makeWords даёт ровно N слов', () => {
    for (const n of [10, 25, 50]) expect(makeWords('ru', n).split(' ')).toHaveLength(n)
  })
  it('все символы текстов есть на клавиатуре своего языка', () => {
    for (const lang of ['ru', 'en'] as const) {
      const t = makeText(lang, 2000)
      for (const ch of new Set(t)) expect(hintFor(lang, ch), `${lang}: «${ch}»`).not.toBeNull()
    }
  })
})

describe('настройки', () => {
  it('битые и чужие значения заменяются умолчаниями', () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS)
    expect(parsePrefs('{oops')).toEqual(DEFAULT_PREFS)
    const p = parsePrefs(JSON.stringify({ textSize: 'xl', sound: true, seconds: 'много', lang: 'en' }))
    expect(p.textSize).toBe('m')
    expect(p.sound).toBe(true)
    expect(p.seconds).toBe(DEFAULT_PREFS.seconds)
    expect(p.lang).toBe('en')
  })

  it('своё время и число слов: целые в допустимых границах сохраняются', () => {
    const p = parsePrefs(JSON.stringify({ seconds: 45, words: 120 }))
    expect(p.seconds).toBe(45)
    expect(p.words).toBe(120)
    expect(parsePrefs(JSON.stringify({ seconds: 5, words: 500 }))).toMatchObject({ seconds: 5, words: 500 })
    expect(parsePrefs(JSON.stringify({ seconds: 600, words: 5 }))).toMatchObject({ seconds: 600, words: 5 })
  })

  it.each([4, 601, 0, -30, 12.5, '30', null, Number.NaN, Infinity])('недопустимое время %s → умолчание', (v) => {
    expect(parsePrefs(JSON.stringify({ seconds: v })).seconds).toBe(DEFAULT_PREFS.seconds)
    expect(isValidSeconds(v)).toBe(false)
  })

  it.each([4, 501, 0, 7.5, '25', null])('недопустимое число слов %s → умолчание', (v) => {
    expect(parsePrefs(JSON.stringify({ words: v })).words).toBe(DEFAULT_PREFS.words)
    expect(isValidWords(v)).toBe(false)
  })

  it('пресеты укладываются в допустимые границы', () => {
    for (const s of SECONDS_PRESETS) expect(isValidSeconds(s)).toBe(true)
    for (const w of WORDS_PRESETS) expect(isValidWords(w)).toBe(true)
  })
})
describe('списки слов (режим «Время» и «Слова»)', () => {
  const RANGE = {
    ru: { re: /^[а-яё]+$/, min: 2, max: 10 },
    en: { re: /^[a-z]+$/, min: 2, max: 9 },
  } as const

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

  for (const lang of ['ru', 'en'] as const) {
    it(`${lang}: не меньше 300 уникальных слов без дубликатов`, () => {
      const list = WORDS[lang]
      expect(list.length).toBeGreaterThanOrEqual(300)
      expect(new Set(list).size).toBe(list.length)
    })

    it(`${lang}: все слова из допустимых букв и нужной длины`, () => {
      const { re, min, max } = RANGE[lang]
      for (const w of WORDS[lang]) {
        expect(w, w).toMatch(re)
        expect(w.length, w).toBeGreaterThanOrEqual(min)
        expect(w.length, w).toBeLessThanOrEqual(max)
      }
    })
  }

  it('makeWords даёт ровно n слов для n = 1, 10, 120', () => {
    for (const lang of ['ru', 'en'] as const) {
      for (const n of [1, 10, 120]) {
        const out = makeWords(lang, n, seeded(n))
        expect(out.split(' ')).toHaveLength(n)
        expect(out).not.toMatch(/^\s|\s$|\s{2}/)
      }
    }
  })

  it('makeWords: слова только из списка языка, без пунктуации и заглавных', () => {
    for (const lang of ['ru', 'en'] as const) {
      const set = new Set(WORDS[lang])
      for (const w of makeWords(lang, 120, seeded(7)).split(' ')) expect(set.has(w), w).toBe(true)
    }
  })

  it('makeWords: два одинаковых слова подряд не встречаются (50 запусков)', () => {
    for (const lang of ['ru', 'en'] as const) {
      for (let seed = 1; seed <= 50; seed++) {
        const words = makeWords(lang, 120, seeded(seed)).split(' ')
        for (let i = 1; i < words.length; i++) expect(words[i]).not.toBe(words[i - 1])
      }
    }
  })

  it('makeWords с подменённым rnd детерминирован', () => {
    const fixed = () => 0.42
    expect(makeWords('ru', 30, fixed)).toBe(makeWords('ru', 30, fixed))
    expect(makeWords('en', 30, seeded(99))).toBe(makeWords('en', 30, seeded(99)))
    // Константный rnd не должен давать повтор подряд.
    const zero = makeWords('en', 20, () => 0).split(' ')
    for (let i = 1; i < zero.length; i++) expect(zero[i]).not.toBe(zero[i - 1])
  })
})
