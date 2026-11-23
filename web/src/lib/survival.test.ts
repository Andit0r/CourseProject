import { describe, expect, it } from 'vitest'
import {
  DENSITY,
  DIFFICULTIES,
  MAX_DT_MS,
  PROFILES,
  Survival,
  crossSec,
  flowFactor,
  formatFlow,
  formatTime,
  keyEffect,
  lanesFor,
  pickPool,
  type Difficulty,
  type SurvivalOptions,
} from './survival'
import { applyScore, bestKey, parseBests } from './survivalRecord'
import { buildSurvivalPayload } from './results'
import { DEFAULT_PREFS, parsePrefs } from './settings.svelte'
import { WORDS } from './words'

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

const measure = (t: string) => t.length * 12 + 16

function make(over: Partial<SurvivalOptions> = {}, seed = 1): Survival {
  return new Survival({
    difficulty: 'grow',
    words: WORDS.ru,
    width: 1000,
    lanes: 5,
    measure,
    gap: 24,
    rnd: seeded(seed),
    ...over,
  })
}

/** Движок с заданными словами вручную. */
function fixed(words: { text: string; x: number; lane?: number }[], over: Partial<SurvivalOptions> = {}): Survival {
  const g = make(over)
  g.words = words.map((w, i) => ({ id: 100 + i, text: w.text, lane: w.lane ?? i % 5, x: w.x, w: measure(w.text) }))
  return g
}

describe('скорость и сложность', () => {
  it('профили: старт и конец по спецификации', () => {
    expect(crossSec('calm', 0)).toBe(14)
    expect(crossSec('calm', 180)).toBe(8)
    expect(crossSec('grow', 0)).toBe(11)
    expect(crossSec('grow', 180)).toBe(5)
    expect(crossSec('hard', 0)).toBe(8)
    expect(crossSec('hard', 120)).toBe(3)
    for (const d of DIFFICULTIES) {
      expect(crossSec(d, 100000)).toBe(PROFILES[d].endSec)
      expect(crossSec(d, -5)).toBe(PROFILES[d].startSec)
    }
  })

  it('скорость потока растёт от ×1,0', () => {
    for (const d of DIFFICULTIES) {
      expect(flowFactor(d, 0)).toBe(1)
      expect(flowFactor(d, 60)).toBeGreaterThan(1)
      expect(flowFactor(d, 120)).toBeGreaterThan(flowFactor(d, 60))
    }
    expect(formatFlow(1)).toBe('×1,0')
    expect(formatFlow(2.449)).toBe('×2,4')
  })

  it('слова реально ускоряются по ходу игры', () => {
    const g = make()
    g.start()
    g.words = [{ id: 900, text: 'тест', lane: 0, x: 900, w: 60 }]
    g.step(MAX_DT_MS)
    const early = 900 - g.words[0].x
    g.elapsedMs = 150000
    g.words[0].x = 900
    g.step(MAX_DT_MS)
    expect(900 - g.words[0].x).toBeGreaterThan(early * 1.5)
  })

  it('время, дорожки, формат', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(125000)).toBe('2:05')
    expect(lanesFor(100, 40)).toBe(4)
    expect(lanesFor(220, 40)).toBe(5)
    expect(lanesFor(900, 40)).toBe(6)
    expect(lanesFor(0, 40)).toBe(4)
  })

  it('пул слов: без дублей, 2–12 знаков', () => {
    const p = pickPool([...WORDS.ru, ...WORDS.ru, 'я', 'абвгдеёжзийклмнопр'])
    expect(new Set(p).size).toBe(p.length)
    expect(p.every((w) => w.length >= 2 && w.length <= 12)).toBe(true)
    expect(pickPool([])).toEqual(['слово'])
    expect(pickPool(['а', 'б'])).toEqual(['а', 'б'])
  })
})

describe('поле и спавн', () => {
  it('в начале слова стоят у правого края, на разных дорожках, игра не идёт', () => {
    const g = make()
    expect(g.phase).toBe('idle')
    expect(g.words.length).toBe(3)
    expect(new Set(g.words.map((w) => w.lane)).size).toBe(3)
    for (const w of g.words) expect(w.x + w.w).toBeLessThanOrEqual(g.width)
    g.step(40)
    expect(g.elapsedMs).toBe(0)
  })

  it('слова не накладываются в дорожке на любой сложности', () => {
    for (const d of DIFFICULTIES) {
      const g = make({ difficulty: d, lanes: 4 }, 7)
      g.start()
      let maxWords = 0
      for (let t = 0; t < 120000 && g.phase === 'running'; t += 16) {
        g.step(16)
        // быстрый игрок убирает ближайшее слово каждые ~700 мс
        if (Math.floor(t / 16) % 44 === 0) {
          const tg = g.target()
          if (tg) {
            g.type(tg.text)
            g.submit()
          }
        }
        maxWords = Math.max(maxWords, g.words.length)
        for (let l = 0; l < g.lanes; l++) {
          const lane = g.words.filter((w) => w.lane === l).sort((a, b) => a.x - b.x)
          for (let i = 1; i < lane.length; i++) {
            expect(lane[i].x).toBeGreaterThanOrEqual(lane[i - 1].x + lane[i - 1].w + g.gap - 1e-6)
          }
        }
      }
      expect(maxWords).toBeLessThanOrEqual(12)
    }
  })

  it('дорожка занята, пока прошлое слово не отошло на зазор', () => {
    const g = fixed([{ text: 'слово', x: 930, lane: 0 }], { lanes: 1 })
    g.start()
    g['nextSpawnMs' as never] = 0 as never
    g.step(16)
    expect(g.words.length).toBe(1) // 930 + w(76) + gap > 1000 → занято
    g.words[0].x = 800
    for (let i = 0; i < 10; i++) g.step(16)
    expect(g.words.length).toBe(2)
    expect(g.words[1].x).toBeGreaterThan(900)
  })

  it('на поле нет одинаковых слов', () => {
    const g = make({}, 3)
    g.start()
    for (let t = 0; t < 20000 && g.phase === 'running'; t += 16) {
      g.step(16)
      const texts = g.words.map((w) => w.text)
      expect(new Set(texts).size).toBe(texts.length)
      g.words.forEach((w) => (w.x = Math.max(w.x, 200))) // граница не достигается
    }
  })

  it('частота появления растёт вместе со скоростью', () => {
    const spawns = (elapsed: number) => {
      const g = make({ difficulty: 'hard', lanes: 6 }, 5)
      g.start()
      g.elapsedMs = elapsed
      let n = 0
      let v = g.version
      for (let t = 0; t < 30000; t += 16) {
        g.step(16)
        g.words.forEach((w) => (w.x = Math.max(w.x, 100)))
        g.words = g.words.filter((w) => w.x > 800 || Math.random() < 2)
        if (g.version !== v) {
          n++
          v = g.version
        }
        g.words.splice(0, Math.max(0, g.words.length - 4))
      }
      return n
    }
    expect(spawns(100000)).toBeGreaterThan(spawns(0))
  })
})

describe('ввод и цель', () => {
  it('цель — ближайшее к границе слово с введённым префиксом', () => {
    const g = fixed([
      { text: 'кот', x: 600, lane: 0 },
      { text: 'котёл', x: 300, lane: 1 },
      { text: 'дом', x: 100, lane: 2 },
    ])
    g.start()
    expect(g.target()?.text).toBe('дом') // пустой префикс: ближайшее
    g.type('к')
    expect(g.target()?.text).toBe('котёл')
    expect(g.nextChar()).toBe('о')
    g.type('о')
    g.type('т')
    expect(g.target()?.text).toBe('котёл')
    expect(g.nextChar()).toBe('ё')
    g.backspace()
    g.backspace()
    expect(g.input).toBe('к')
    g.type('ж')
    expect(g.target()).toBeNull()
    expect(g.invalid).toBe(true)
    expect(g.nextChar()).toBeNull()
  })

  it('слово за правым краем не считается целью', () => {
    const g = fixed([{ text: 'кот', x: 1000 }])
    g.start()
    expect(g.target()).toBeNull()
  })

  it('регистр учитывается как есть', () => {
    const g = fixed([{ text: 'кот', x: 500 }])
    g.start()
    g.type('К')
    expect(g.invalid).toBe(true)
  })

  it('верная отправка: слово спасено, счёт +1, строка очищена', () => {
    const g = fixed([
      { text: 'кот', x: 600, lane: 0 },
      { text: 'дом', x: 300, lane: 1 },
    ])
    g.type('к')
    expect(g.phase).toBe('running') // первый символ запускает игру
    g.type('о')
    g.type('т')
    const r = g.submit()
    expect(r.kind).toBe('saved')
    expect(g.saved).toBe(1)
    expect(g.savedChars).toBe(3)
    expect(g.input).toBe('')
    expect(g.words.map((w) => w.text)).toEqual(['дом'])
  })

  it('точное совпадение дальнего слова спасает именно его', () => {
    const g = fixed([
      { text: 'котёл', x: 100, lane: 0 },
      { text: 'кот', x: 700, lane: 1 },
    ])
    g.start()
    for (const c of 'кот') g.type(c)
    expect(g.target()?.text).toBe('котёл')
    const r = g.submit()
    expect(r.kind === 'saved' && r.word.text).toBe('кот')
  })

  it('неверная отправка: ошибка, строка очищена, игра идёт', () => {
    const g = fixed([{ text: 'кот', x: 600 }])
    g.start()
    g.type('к')
    g.type('о')
    expect(g.submit().kind).toBe('miss')
    expect(g.errors).toBe(1)
    expect(g.input).toBe('')
    expect(g.phase).toBe('running')
    expect(g.words.length).toBe(1)
    expect(g.submit().kind).toBe('empty')
    expect(g.errors).toBe(1)
  })

  it('точность — верные отправки / все', () => {
    const g = fixed([
      { text: 'кот', x: 600, lane: 0 },
      { text: 'дом', x: 500, lane: 1 },
    ])
    g.start()
    expect(g.accuracy).toBe(100)
    for (const c of 'кот') g.type(c)
    g.submit()
    g.type('х')
    g.submit()
    expect(g.accuracy).toBe(50)
  })

  it('Backspace и Ctrl+Backspace', () => {
    const g = fixed([{ text: 'кот', x: 600 }])
    g.start()
    g.type('к')
    g.type('о')
    g.backspace()
    expect(g.input).toBe('к')
    g.type('о')
    g.backspace(true)
    expect(g.input).toBe('')
    g.backspace()
    expect(g.input).toBe('')
  })

  it('на паузе ввод заблокирован, слова стоят', () => {
    const g = fixed([{ text: 'кот', x: 600 }])
    g.start()
    g.step(40)
    const x = g.words[0].x
    g.pause()
    expect(g.phase).toBe('paused')
    expect(g.type('к')).toBe(false)
    expect(g.submit().kind).toBe('ignored')
    g.step(50)
    expect(g.words[0].x).toBe(x)
    g.resume()
    g.step(40)
    expect(g.words[0].x).toBeLessThan(x)
  })

  it('tick по инъецированным часам: после паузы без скачка', () => {
    let now = 1000
    const g = fixed([{ text: 'кот', x: 600 }], { clock: () => now })
    g.start()
    now += 30
    g.tick()
    expect(g.elapsedMs).toBe(30)
    g.pause()
    now += 60000
    g.resume()
    now += 20
    g.tick()
    expect(g.elapsedMs).toBe(50)
  })

  it('шаг ограничен MAX_DT_MS', () => {
    const g = fixed([{ text: 'кот', x: 600 }])
    g.start()
    g.step(5000)
    expect(g.elapsedMs).toBe(MAX_DT_MS)
    g.step(-10)
    expect(g.elapsedMs).toBe(MAX_DT_MS)
  })
})

describe('конец игры', () => {
  it('слово дошло левым краем до границы: игра окончена, слово запомнено', () => {
    const g = fixed([
      { text: 'кот', x: 3, lane: 0 },
      { text: 'дом', x: 500, lane: 1 },
    ])
    g.start()
    const v = g.version
    g.step(50)
    expect(g.phase).toBe('over')
    expect(g.missed?.text).toBe('кот')
    expect(g.missed?.x).toBe(0)
    expect(g.version).toBeGreaterThan(v)
    expect(g.type('д')).toBe(false)
    g.step(50)
    expect(g.elapsedMs).toBe(50)
  })

  it('пока слово не дошло, игра продолжается', () => {
    const g = fixed([{ text: 'кот', x: 200 }])
    g.start()
    for (let i = 0; i < 20; i++) g.step(16)
    expect(g.phase).toBe('running')
  })

  it('итог: метрики', () => {
    const g = fixed([{ text: 'кот', x: 600 }])
    g.start()
    for (let i = 0; i < 20; i++) g.step(50) // 1000 мс
    for (const c of 'кот') g.type(c)
    g.submit()
    const s = g.summary()
    expect(s.saved).toBe(1)
    expect(s.durationMs).toBe(1000)
    expect(s.cpm).toBeCloseTo(180, 5)
    expect(s.wpm).toBeCloseTo(36, 5)
    expect(s.accuracy).toBe(100)
    expect(s.consistency).toBe(100)
  })
})

describe('ресайз', () => {
  it('позиции пересчитываются пропорционально, ширины замеряются заново', () => {
    const g = fixed([
      { text: 'кот', x: 500, lane: 0 },
      { text: 'дом', x: 250, lane: 1 },
    ])
    g.resize(500)
    expect(g.width).toBe(500)
    expect(g.words[0].x).toBeCloseTo(250)
    expect(g.words[1].x).toBeCloseTo(125)
  })

  it('после ресайза слова одной дорожки не слипаются', () => {
    const g = fixed([
      { text: 'котёнок', x: 500, lane: 0 },
      { text: 'дом', x: 640, lane: 0 },
    ])
    g.resize(300, 30)
    const [a, b] = g.words
    expect(b.x).toBeGreaterThanOrEqual(a.x + a.w + 30 - 1e-6)
  })
})

// ---- симуляция игроков ----

/** Безупречный игрок: печатает ближайшее к границе слово и пробел, cps знаков в секунду. */
function simulate(difficulty: Difficulty, cps: number, maxSec: number, seed: number) {
  const g = make({ difficulty, lanes: 5 }, seed)
  const msPerChar = 1000 / cps
  g.start()
  let budget = 0
  let plan: string | null = null
  let idx = 0
  let sum = 0
  let n = 0
  for (let t = 0; t < maxSec * 1000 && g.phase === 'running'; t += 16) {
    g.step(16)
    sum += g.words.length
    n++
    budget += 16
    while (budget >= msPerChar && g.phase === 'running') {
      if (plan === null) {
        const tg = g.target()
        if (!tg) {
          budget = 0
          break
        }
        plan = tg.text + ' '
        idx = 0
      }
      budget -= msPerChar
      const ch = plan[idx++]
      if (ch === ' ') {
        g.submit()
        plan = null
      } else g.type(ch)
    }
  }
  return { over: g.phase === 'over', ms: g.elapsedMs, saved: g.saved, avgWords: n ? sum / n : 0, g }
}

describe('симуляция игроков', () => {
  // 60 WPM = 300 зн/мин = 5 знаков в секунду; 20 слов/мин при слове ~6,5 знака с пробелом ≈ 2,2 знака в секунду.
  const PERFECT = 5
  const SLOW = 2.2

  it('безупречный игрок (60 WPM) держится на «Спокойной» не меньше 3 минут', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = simulate('calm', PERFECT, 180, seed)
      expect(r.over, `seed ${seed}: проиграл на ${Math.round(r.ms / 1000)} с`).toBe(false)
      expect(r.saved).toBeGreaterThan(60)
    }
  })

  it('медленный игрок (20 слов/мин) рано или поздно проигрывает на любой сложности', () => {
    for (const d of DIFFICULTIES) {
      for (const seed of [1, 2, 3]) {
        const r = simulate(d, SLOW, 3600, seed)
        expect(r.over, `${d} seed ${seed}`).toBe(true)
        expect(r.ms).toBeLessThan(8 * 60 * 1000)
      }
    }
  })

  it('на более жёсткой сложности медленный игрок проигрывает раньше', () => {
    const avg = (d: Difficulty) => [1, 2, 3, 4].reduce((s, seed) => s + simulate(d, SLOW, 3600, seed).ms, 0) / 4
    expect(avg('hard')).toBeLessThan(avg('calm'))
  })

  it('на поле в среднем 4–7 слов, когда игрок отстаёт от потока, и заметно меньше, когда успевает', () => {
    const slow = simulate('calm', SLOW, 60, 11)
    expect(slow.avgWords).toBeGreaterThanOrEqual(4)
    expect(slow.avgWords).toBeLessThanOrEqual(7)
    const fast = simulate('calm', PERFECT, 60, 11)
    expect(fast.avgWords).toBeGreaterThanOrEqual(0.5)
    expect(fast.avgWords).toBeLessThan(slow.avgWords)
    expect(DENSITY).toBe(5)
  })
})

// ---- результат, рекорд, настройки ----

describe('результат и рекорд', () => {
  it('тело для API: режим, язык, score = спасённые слова', () => {
    const g = fixed([{ text: 'кот', x: 600 }])
    g.start()
    for (let i = 0; i < 20; i++) g.step(50)
    for (const c of 'кот') g.type(c)
    g.submit()
    g.type('х')
    g.submit()
    const p = buildSurvivalPayload('en', g.summary())
    expect(p.mode).toBe('survival')
    expect(p.language).toBe('en')
    expect(p.durationSec).toBe(1)
    expect(p.score).toBe(1)
    expect(p.errors).toBe(1)
    expect(p.accuracy).toBe(50)
    expect(p.consistency).toBe(100)
    expect(p.keyStats).toEqual([])
    expect(p.wpm).toBeCloseTo(36)
    expect(p.cpm).toBeCloseTo(180)
  })

  it('длительность — минимум 1 с даже для мгновенной игры', () => {
    const p = buildSurvivalPayload('ru', { saved: 0, errors: 0, accuracy: 100, durationMs: 0, cpm: 0, wpm: 0, consistency: 100, flow: 1 })
    expect(p.durationSec).toBe(1)
    expect(p.score).toBe(0)
  })

  it('рекорд: новый строго больше прежнего, ключ — сложность + язык', () => {
    const k = bestKey('grow', 'ru')
    expect(k).toBe('grow:ru')
    let r = applyScore({}, k, 12)
    expect(r).toMatchObject({ best: 12, isNew: true })
    r = applyScore(r.bests, k, 12)
    expect(r).toMatchObject({ best: 12, isNew: false })
    r = applyScore(r.bests, k, 7)
    expect(r).toMatchObject({ best: 12, isNew: false })
    r = applyScore(r.bests, k, 20)
    expect(r).toMatchObject({ best: 20, isNew: true })
    expect(applyScore(r.bests, 'hard:ru', 0).isNew).toBe(false)
    expect(r.bests['hard:ru']).toBeUndefined()
  })

  it('рекорды из localStorage: мусор отбрасывается', () => {
    expect(parseBests(null)).toEqual({})
    expect(parseBests('{oops')).toEqual({})
    expect(parseBests('[1,2]')).toEqual({})
    expect(parseBests('5')).toEqual({})
    expect(
      parseBests(JSON.stringify({ 'grow:ru': 7, 'calm:en': -1, 'x:ru': 3, 'hard:en': 2.5, 'hard:ru': '9', 'calm:ru': 4 })),
    ).toEqual({ 'grow:ru': 7, 'calm:ru': 4 })
  })
})

describe('настройка сложности', () => {
  it('по умолчанию «Растёт»', () => {
    expect(DEFAULT_PREFS.difficulty).toBe('grow')
    expect(parsePrefs(null).difficulty).toBe('grow')
  })
  it('допустимое значение читается, мусор — нет', () => {
    expect(parsePrefs(JSON.stringify({ difficulty: 'hard' })).difficulty).toBe('hard')
    for (const bad of ['"hard"', 5, null, {}, 'HARD', 'easy']) {
      expect(parsePrefs(JSON.stringify({ difficulty: bad })).difficulty).toBe('grow')
    }
  })
  it('режим «Выживание» сохраняется в prefs', () => {
    expect(parsePrefs(JSON.stringify({ mode: 'survival' })).mode).toBe('survival')
    expect(parsePrefs(JSON.stringify({ mode: 'nope' })).mode).toBe('time')
  })
})

describe('пауза и ввод', () => {
  it('на паузе клавиша только возобновляет, строка ввода сохраняется', () => {
    expect(keyEffect('paused')).toBe('resume')
    expect(keyEffect('running')).toBe('act')
    expect(keyEffect('idle')).toBe('act')
    expect(keyEffect('over')).toBe('ignore')
    const g = fixed([{ text: 'кот', x: 600 }])
    g.start()
    g.type('к')
    g.pause()
    // движок на паузе ввод не принимает; UI по keyEffect не вызывает type/submit/backspace
    expect(g.type('щ')).toBe(false)
    g.backspace()
    expect(g.submit().kind).toBe('ignored')
    expect(g.input).toBe('к')
    g.resume()
    expect(g.input).toBe('к')
  })
})
