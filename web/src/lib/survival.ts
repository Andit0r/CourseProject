// Движок режима «Выживание» («Поток слов»). Чистая логика без DOM и Svelte:
// ширины слов задаёт UI (measure), время идёт только через step(dt), случайность и часы инъецируются.
import { consistency } from './metrics'

export type Difficulty = 'calm' | 'grow' | 'hard'
export const DIFFICULTIES: readonly Difficulty[] = ['calm', 'grow', 'hard']
export const DEFAULT_DIFFICULTY: Difficulty = 'grow'
export const isDifficulty = (v: unknown): v is Difficulty => DIFFICULTIES.includes(v as Difficulty)
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { calm: 'Спокойная', grow: 'Растёт', hard: 'Жёсткая' }

/** За сколько секунд слово пересекает поле: от startSec линейно до endSec за rampSec, дальше держится. */
export interface SpeedProfile {
  startSec: number
  endSec: number
  rampSec: number
}
export const PROFILES: Record<Difficulty, SpeedProfile> = {
  calm: { startSec: 14, endSec: 8, rampSec: 180 },
  grow: { startSec: 11, endSec: 5, rampSec: 180 },
  hard: { startSec: 8, endSec: 3, rampSec: 120 },
}

/** Сколько слов в среднем «помещается» в один пересечённый поля: частота появления = DENSITY / время пересечения. */
export const DENSITY = 5
/** Предел шага симуляции: после зависания вкладки слова не «прыгают» к границе. */
export const MAX_DT_MS = 50
/** Не больше слов на поле одновременно. */
export const MAX_WORDS = 12
export const MIN_LANES = 4
export const MAX_LANES = 6
const RETRY_MS = 120
const WORD_LEN_MIN = 2
const WORD_LEN_MAX = 12
const MAX_INPUT = 40

/** Время пересечения поля словом на секунде игры tSec. */
export function crossSec(d: Difficulty, tSec: number): number {
  const p = PROFILES[d]
  const k = Math.min(1, Math.max(0, tSec / p.rampSec))
  return p.startSec + (p.endSec - p.startSec) * k
}

/** Скорость потока относительно старта: ×1,0 … ×N. */
export function flowFactor(d: Difficulty, tSec: number): number {
  return PROFILES[d].startSec / crossSec(d, tSec)
}

/** Число дорожек по высоте поля: 4–6, не теснее одной строки слова. */
export function lanesFor(fieldH: number, rowH: number): number {
  if (!(fieldH > 0) || !(rowH > 0)) return MIN_LANES
  return Math.min(MAX_LANES, Math.max(MIN_LANES, Math.floor(fieldH / rowH)))
}

export interface SWord {
  id: number
  text: string
  lane: number
  /** Левый край слова в px поля; 0 — красная граница. */
  x: number
  /** Ширина слова в px. */
  w: number
}

export type Phase = 'idle' | 'running' | 'paused' | 'over'
export type SubmitResult = { kind: 'saved'; word: SWord } | { kind: 'miss' } | { kind: 'empty' } | { kind: 'ignored' }

export interface SurvivalOptions {
  difficulty: Difficulty
  words: readonly string[]
  /** Ширина поля в px (от красной границы до правого края). */
  width: number
  lanes: number
  /** Ширина слова в px (UI замеряет шрифт). */
  measure: (text: string) => number
  /** Безопасный зазор между словами одной дорожки, px. */
  gap?: number
  rnd?: () => number
  /** Часы в мс для tick(); по умолчанию performance.now. */
  clock?: () => number
}

export interface SurvivalSummary {
  saved: number
  errors: number
  /** Верно отправленные слова / все отправки, 0..100. */
  accuracy: number
  durationMs: number
  /** Символов спасённых слов за минуту игры. */
  cpm: number
  /** cpm ÷ 5. */
  wpm: number
  consistency: number
  /** Скорость потока в конце игры. */
  flow: number
}

/** Слова для игры: без дублей, 2–12 знаков. Если подходящих мало — как есть. */
export function pickPool(words: readonly string[]): string[] {
  const uniq = [...new Set(words.filter((w) => typeof w === 'string' && w.length > 0))]
  const ok = uniq.filter((w) => w.length >= WORD_LEN_MIN && w.length <= WORD_LEN_MAX)
  const pool = ok.length >= 10 ? ok : uniq
  return pool.length > 0 ? pool : ['слово']
}

export class Survival {
  readonly difficulty: Difficulty
  readonly lanes: number
  phase: Phase = 'idle'
  /** Живые слова на поле. Объекты меняются на месте (x), массив — только при спавне/удалении. */
  words: SWord[] = []
  input = ''
  saved = 0
  savedChars = 0
  correct = 0
  errors = 0
  /** Время игры в мс (паузы не считаются). */
  elapsedMs = 0
  /** Слово, дошедшее до границы. */
  missed: SWord | null = null
  /** Растёт при спавне, удалении и конце игры: UI перерисовывает список слов. */
  version = 0
  width: number
  gap: number

  private measure: (text: string) => number
  private pool: string[]
  private rnd: () => number
  private clock: () => number
  private nextId = 1
  private nextSpawnMs = 0
  private lastTick: number | null = null
  private log: { t: number; chars: number }[] = []

  constructor(o: SurvivalOptions) {
    this.difficulty = o.difficulty
    this.lanes = Math.max(1, Math.round(o.lanes))
    this.width = Math.max(1, o.width)
    this.measure = o.measure
    this.gap = o.gap ?? 24
    this.rnd = o.rnd ?? Math.random
    this.clock = o.clock ?? (() => performance.now())
    this.pool = pickPool(o.words)
    this.prime()
    this.nextSpawnMs = this.interval() * 0.6
  }

  /** Стартовая расстановка: несколько слов у правого края на разных дорожках. */
  private prime() {
    const lanes = shuffleIdx(this.lanes, this.rnd)
    const n = Math.min(3, this.lanes)
    for (let i = 0; i < n; i++) {
      const text = this.pickText()
      const w = this.measure(text)
      const x = Math.max(this.width * 0.35, this.width - w - 8 - i * this.width * 0.1)
      this.words.push({ id: this.nextId++, text, lane: lanes[i], x, w })
    }
    this.version++
  }

  /** Время пересечения поля сейчас, с. */
  get cross(): number {
    return crossSec(this.difficulty, this.elapsedMs / 1000)
  }
  /** Скорость потока относительно старта. */
  get flow(): number {
    return flowFactor(this.difficulty, this.elapsedMs / 1000)
  }
  /** Средний интервал между появлениями, мс. */
  private interval(): number {
    return (this.cross * 1000) / DENSITY
  }

  private pickText(): string {
    for (let i = 0; i < 12; i++) {
      const t = this.pool[Math.min(this.pool.length - 1, Math.floor(this.rnd() * this.pool.length))]
      if (!this.words.some((w) => w.text === t)) return t
    }
    return this.pool[Math.min(this.pool.length - 1, Math.floor(this.rnd() * this.pool.length))]
  }

  private laneFree(lane: number): boolean {
    for (const w of this.words) if (w.lane === lane && w.x + w.w + this.gap > this.width) return false
    return true
  }

  private trySpawn(): boolean {
    if (this.words.length >= MAX_WORDS) return false
    const free: number[] = []
    for (let l = 0; l < this.lanes; l++) if (this.laneFree(l)) free.push(l)
    if (free.length === 0) return false
    const lane = free[Math.min(free.length - 1, Math.floor(this.rnd() * free.length))]
    const text = this.pickText()
    this.words.push({ id: this.nextId++, text, lane, x: this.width, w: this.measure(text) })
    this.version++
    return true
  }

  // ---- управление ----
  start(): void {
    if (this.phase !== 'idle') return
    this.phase = 'running'
    this.lastTick = this.clock()
  }
  pause(): void {
    if (this.phase !== 'running') return
    this.phase = 'paused'
    this.lastTick = null
  }
  resume(): void {
    if (this.phase !== 'paused') return
    this.phase = 'running'
    this.lastTick = this.clock()
  }

  /** Шаг по часам: dt считается от прошлого вызова (после паузы — с нуля). */
  tick(): void {
    const now = this.clock()
    const dt = this.lastTick === null ? 0 : now - this.lastTick
    this.lastTick = now
    this.step(dt)
  }

  /** Сдвинуть игру на dtMs (ограничено MAX_DT_MS). Вне фазы running ничего не делает. */
  step(dtMs: number): void {
    if (this.phase !== 'running') return
    const dt = Math.min(MAX_DT_MS, Math.max(0, dtMs))
    if (dt === 0) return
    const dx = ((this.width / this.cross) * dt) / 1000
    this.elapsedMs += dt
    for (const w of this.words) {
      w.x -= dx
      if (w.x <= 0 && (this.missed === null || w.x < this.missed.x)) this.missed = w
    }
    if (this.missed) {
      this.missed.x = 0
      this.phase = 'over'
      this.lastTick = null
      this.version++
      return
    }
    this.nextSpawnMs -= dt
    if (this.nextSpawnMs <= 0) {
      // интервал ±40 %: поток не метроном
      this.nextSpawnMs = this.trySpawn() ? this.interval() * (0.6 + 0.8 * this.rnd()) : RETRY_MS
    }
  }

  /** Изменилась ширина поля / шрифт: позиции пересчитываются пропорционально, ширины слов замеряются заново. */
  resize(width: number, gap?: number): void {
    const nw = Math.max(1, width)
    const k = nw / this.width
    this.width = nw
    if (gap !== undefined) this.gap = gap
    for (const w of this.words) {
      w.x *= k
      w.w = this.measure(w.text)
    }
    // слова одной дорожки не должны слипаться: при необходимости сдвигаем к правому краю (от границы)
    for (let l = 0; l < this.lanes; l++) {
      const lane = this.words.filter((w) => w.lane === l).sort((a, b) => a.x - b.x)
      for (let i = 1; i < lane.length; i++) {
        const min = lane[i - 1].x + lane[i - 1].w + this.gap
        if (lane[i].x < min) lane[i].x = min
      }
    }
    this.version++
  }

  // ---- ввод ----
  /** Видно ли слово игроку (его левый край уже на поле). */
  private visible(w: SWord): boolean {
    return w.x < this.width
  }

  /** Ближайшее к границе видимое слово, начинающееся с введённого префикса. */
  target(): SWord | null {
    let best: SWord | null = null
    for (const w of this.words) {
      if (!this.visible(w) || !w.text.startsWith(this.input)) continue
      if (best === null || w.x < best.x) best = w
    }
    return best
  }

  /** Следующий символ цели (после полного слова — пробел); null, если цели нет. */
  nextChar(): string | null {
    const t = this.target()
    if (!t) return null
    return this.input.length < t.text.length ? t.text[this.input.length] : ' '
  }

  /** Введённый префикс не подходит ни к одному слову. */
  get invalid(): boolean {
    return this.input !== '' && this.target() === null
  }

  /** Добавить символ в строку ввода. Первый символ запускает игру. */
  type(ch: string): boolean {
    if (this.phase === 'idle') this.start()
    if (this.phase !== 'running' || ch === '') return false
    if (this.input.length + ch.length > MAX_INPUT) return false
    this.input += ch
    return true
  }

  backspace(all = false): void {
    if (this.phase !== 'running') return
    this.input = all ? '' : this.input.slice(0, -1)
  }

  /** Пробел/Enter: отправить введённое слово. */
  submit(): SubmitResult {
    if (this.phase !== 'running') return { kind: 'ignored' }
    if (this.input === '') return { kind: 'empty' }
    let hit: SWord | null = null
    for (const w of this.words) {
      if (this.visible(w) && w.text === this.input && (hit === null || w.x < hit.x)) hit = w
    }
    this.input = ''
    if (!hit) {
      this.errors++
      return { kind: 'miss' }
    }
    this.words.splice(this.words.indexOf(hit), 1)
    this.version++
    this.saved++
    this.correct++
    this.savedChars += hit.text.length
    this.log.push({ t: this.elapsedMs, chars: hit.text.length })
    return { kind: 'saved', word: hit }
  }

  // ---- метрики ----
  get accuracy(): number {
    const total = this.correct + this.errors
    return total === 0 ? 100 : (this.correct / total) * 100
  }
  get cpm(): number {
    return this.elapsedMs <= 0 ? 0 : (this.savedChars * 60000) / this.elapsedMs
  }

  /** Ровность темпа: знаки спасённых слов по полным 10-секундным окнам; меньше трёх окон — 100. */
  private consistencyScore(): number {
    const WIN = 10000
    const n = Math.floor(this.elapsedMs / WIN)
    if (n < 3) return 100
    const buckets = new Array<number>(n).fill(0)
    for (const e of this.log) {
      const i = Math.floor(e.t / WIN)
      if (i < n) buckets[i] += e.chars
    }
    return consistency(buckets.map((c) => (c * 60000) / WIN))
  }

  summary(): SurvivalSummary {
    const cpm = this.cpm
    return {
      saved: this.saved,
      errors: this.errors,
      accuracy: this.accuracy,
      durationMs: this.elapsedMs,
      cpm,
      wpm: cpm / 5,
      consistency: this.consistencyScore(),
      flow: this.flow,
    }
  }
}

function shuffleIdx(n: number, rnd: () => number): number[] {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Что делает нажатие клавиши в данной фазе: на паузе клавиша только снимает паузу и не вводится. */
export function keyEffect(phase: Phase): 'act' | 'resume' | 'ignore' {
  if (phase === 'paused') return 'resume'
  return phase === 'over' ? 'ignore' : 'act'
}

/** Время игры «м:сс». */
export function formatTime(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** «×1,4» */
export function formatFlow(f: number): string {
  return `×${(Math.round(f * 10) / 10).toFixed(1).replace('.', ',')}`
}
