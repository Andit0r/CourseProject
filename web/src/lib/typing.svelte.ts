// Логика набора: состояние забега без DOM. Время передаётся параметром `now` (мс),
// поэтому класс детерминирован и легко тестируется.
import { countCorrectChars, summarize, wpm, accuracy, type Keystroke, type RunSummary } from './metrics'

export type Mode =
  | { kind: 'time'; seconds: number }
  | { kind: 'words'; count: number }
  | { kind: 'quotes' }
  | { kind: 'code' }
  | { kind: 'errors'; count: number }
export type Status = 'idle' | 'running' | 'paused' | 'finished'

export type KeyResult = 'ignored' | 'typed' | 'error' | 'backspace' | 'finished'

/** Печатный символ: ровно один code point, не управляющая клавиша. */
export function isPrintableKey(key: string): boolean {
  return [...key].length === 1 && key >= ' '
}

export class TypingSession {
  target = $state('')
  input = $state('')
  status = $state<Status>('idle')
  mode: Mode = $state({ kind: 'time', seconds: 30 })
  keys: Keystroke[] = $state([])

  /**
   * Позиции, заполненные автоотступом (режим «Код»): пробелы после перевода строки
   * вписываются сами, как в IDE. Это не нажатия: в keys и в метрики не попадают.
   */
  private auto = new Set<number>()
  private startedAt = 0
  private pausedAt = 0
  private pausedTotal = 0
  private finishedElapsed = 0

  constructor(target: string, mode: Mode) {
    this.target = target
    this.mode = mode
  }

  /** Сбросить забег (опционально с новым текстом/режимом). */
  reset(target = this.target, mode = this.mode): void {
    this.target = target
    this.mode = mode
    this.input = ''
    this.status = 'idle'
    this.keys = []
    this.auto = new Set()
    this.startedAt = 0
    this.pausedAt = 0
    this.pausedTotal = 0
    this.finishedElapsed = 0
  }

  /** Дописать текст (режим «Время», когда эталон заканчивается). */
  extend(more: string): void {
    this.target = this.target + more
  }

  get position(): number {
    return this.input.length
  }

  get nextChar(): string | null {
    return this.input.length < this.target.length ? this.target[this.input.length] : null
  }

  /** Активное время забега в мс (без пауз). */
  elapsed(now: number): number {
    switch (this.status) {
      case 'idle':
        return 0
      case 'finished':
        return this.finishedElapsed
      case 'paused':
        return this.pausedAt - this.startedAt - this.pausedTotal
      case 'running':
        return now - this.startedAt - this.pausedTotal
    }
  }

  /** Для режима «Время» — сколько осталось, мс. */
  remaining(now: number): number {
    if (this.mode.kind !== 'time') return 0
    return Math.max(0, this.mode.seconds * 1000 - this.elapsed(now))
  }

  /** Автоотступ включён в режиме «Код». */
  get autoIndent(): boolean {
    return this.mode.kind === 'code'
  }

  /** Сколько символов вписано автоотступом (они не считаются набранными в метриках). */
  get autoCount(): number {
    void this.input
    return this.auto.size
  }

  /** Верно набранные символы (без автоотступа). */
  get correctChars(): number {
    return countCorrectChars(this.target, this.input) - this.autoCount
  }

  get errorCount(): number {
    let n = 0
    for (const k of this.keys) if (!k.ok) n++
    return n
  }

  /** Индексы позиций, где сейчас стоит неверный символ. */
  get wrongPositions(): Set<number> {
    const s = new Set<number>()
    for (let i = 0; i < this.input.length; i++) if (this.input[i] !== this.target[i]) s.add(i)
    return s
  }

  /** Количество полностью набранных слов (по пробелам в эталоне до курсора). */
  get wordsTyped(): number {
    let n = 0
    for (let i = 0; i < this.input.length; i++) if (this.target[i] === ' ') n++
    if (this.input.length === this.target.length && this.target.length > 0) n++
    return n
  }

  liveWpm(now: number): number {
    const ms = this.elapsed(now)
    return ms < 1000 ? 0 : wpm(this.correctChars, ms)
  }

  liveAccuracy(): number {
    return accuracy(this.keys.length - this.errorCount, this.keys.length)
  }

  pause(now: number): void {
    if (this.status !== 'running') return
    this.status = 'paused'
    this.pausedAt = now
  }

  resume(now: number): void {
    if (this.status !== 'paused') return
    this.pausedTotal += now - this.pausedAt
    this.status = 'running'
  }

  togglePause(now: number): void {
    if (this.status === 'running') this.pause(now)
    else if (this.status === 'paused') this.resume(now)
  }

  /** Проверка таймера; вызывать периодически. Возвращает true, если забег завершился. */
  tick(now: number): boolean {
    if (this.status !== 'running' || this.mode.kind !== 'time') return false
    if (this.elapsed(now) >= this.mode.seconds * 1000) {
      this.finish(this.startedAt + this.pausedTotal + this.mode.seconds * 1000)
      return true
    }
    return false
  }

  finish(now: number): void {
    if (this.status === 'finished' || this.status === 'idle') return
    if (this.status === 'paused') this.resume(now)
    let ms = now - this.startedAt - this.pausedTotal
    if (this.mode.kind === 'time') ms = Math.min(ms, this.mode.seconds * 1000)
    this.finishedElapsed = ms
    this.status = 'finished'
  }

  /** Обработать нажатие. `key` — значение KeyboardEvent.key. */
  handleKey(key: string, now: number): KeyResult {
    if (this.status === 'finished') return 'ignored'
    if (this.tick(now)) return 'finished'

    if (key === 'Backspace') {
      if (this.status === 'paused') this.resume(now)
      // Автоотступ стирается вместе с переводом строки, который его вызвал.
      let len = this.input.length
      while (len > 0 && this.auto.has(len - 1)) this.auto.delete(--len)
      if (len === 0) {
        if (len !== this.input.length) this.input = ''
        return 'ignored'
      }
      this.input = this.input.slice(0, len - 1)
      return 'backspace'
    }

    // '\n' — Enter в режиме «Код» (App передаёт его только там, где в тексте есть переносы).
    if (!isPrintableKey(key) && key !== '\n') return 'ignored'
    if (this.input.length >= this.target.length) return 'ignored'

    if (this.status === 'idle') {
      this.status = 'running'
      this.startedAt = now
    } else if (this.status === 'paused') {
      this.resume(now)
    }

    const ch = this.target[this.input.length]
    const ok = key === ch
    let input = this.input + key
    this.keys = [...this.keys, { t: this.elapsed(now), ok, ch }]
    if (ok && key === '\n' && this.autoIndent) {
      while (input.length < this.target.length && this.target[input.length] === ' ') {
        this.auto.add(input.length)
        input += ' '
      }
    }
    this.input = input

    if (this.input.length >= this.target.length) {
      this.finish(now)
      return 'finished'
    }
    return ok ? 'typed' : 'error'
  }

  summary(): RunSummary {
    return summarize(this.target, this.input, this.keys, this.finishedElapsed, this.auto.size)
  }
}
