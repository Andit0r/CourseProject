// Звук клавиш через WebAudio, без аудиофайлов. Вариант и громкость — из стора темы,
// общее включение — prefs.sound (панель настроек окна печати).
import { appearance } from './theme.svelte'
import type { SoundKind } from './themeSettings'

let ctx: AudioContext | null = null
let noise: AudioBuffer | null = null

/** AudioContext создаётся лениво — только по действию пользователя (нажатие клавиши, кнопка). */
function audio(): AudioContext {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  return ctx
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noise && noise.sampleRate === c.sampleRate) return noise
  const len = Math.floor(c.sampleRate * 0.25)
  noise = c.createBuffer(1, len, c.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  return noise
}

/** Небольшой случайный разброс, чтобы одинаковые нажатия не звучали как пулемёт. */
const jitter = (v: number, spread = 0.06) => v * (1 + (Math.random() * 2 - 1) * spread)

interface Env {
  at: number
  peak: number
  attack?: number
  decay: number
}

function envelope(c: AudioContext, out: AudioNode, { at, peak, attack = 0.002, decay }: Env): GainNode {
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay)
  g.connect(out)
  return g
}

/** Тон с падением частоты. */
function tone(c: AudioContext, out: AudioNode, type: OscillatorType, f0: number, f1: number, env: Env): void {
  const o = c.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f0, env.at)
  o.frequency.exponentialRampToValueAtTime(f1, env.at + env.decay)
  o.connect(envelope(c, out, env))
  o.start(env.at)
  o.stop(env.at + (env.attack ?? 0.002) + env.decay + 0.02)
}

/** Отфильтрованный шум: щелчок, удар, шорох. */
function burst(c: AudioContext, out: AudioNode, filter: BiquadFilterType, freq: number, q: number, env: Env): void {
  const src = c.createBufferSource()
  src.buffer = noiseBuffer(c)
  const f = c.createBiquadFilter()
  f.type = filter
  f.frequency.value = freq
  f.Q.value = q
  src.connect(f).connect(envelope(c, out, env))
  const offset = Math.random() * 0.15
  src.start(env.at, offset)
  src.stop(env.at + (env.attack ?? 0.002) + env.decay + 0.02)
}

function playKind(c: AudioContext, out: AudioNode, kind: SoundKind, t: number): void {
  switch (kind) {
    case 'soft':
      tone(c, out, 'sine', jitter(520), 260, { at: t, peak: 0.5, attack: 0.004, decay: 0.07 })
      burst(c, out, 'lowpass', 1800, 0.7, { at: t, peak: 0.12, decay: 0.03 })
      break
    case 'mech':
      // щелчок переключателя и упор клавиши в плату
      burst(c, out, 'bandpass', jitter(3800, 0.1), 1.6, { at: t, peak: 0.9, attack: 0.001, decay: 0.018 })
      tone(c, out, 'triangle', jitter(190), 110, { at: t + 0.012, peak: 0.45, decay: 0.05 })
      burst(c, out, 'lowpass', 900, 0.8, { at: t + 0.012, peak: 0.25, decay: 0.04 })
      break
    case 'typewriter':
      // удар литеры, металлический призвук и стук каретки
      burst(c, out, 'highpass', 2400, 0.8, { at: t, peak: 0.75, attack: 0.001, decay: 0.03 })
      tone(c, out, 'square', jitter(1650, 0.03), 1500, { at: t, peak: 0.07, decay: 0.09 })
      tone(c, out, 'sine', jitter(140), 80, { at: t + 0.006, peak: 0.55, decay: 0.07 })
      break
    case 'tick':
      tone(c, out, 'sine', jitter(2600, 0.04), 2200, { at: t, peak: 0.22, attack: 0.001, decay: 0.014 })
      break
  }
}

/** Ошибка — ниже и глуше любого варианта нажатия. */
function playError(c: AudioContext, out: AudioNode, kind: SoundKind, t: number): void {
  const soft = kind === 'tick' ? 0.6 : 1
  tone(c, out, 'sine', 150, 82, { at: t, peak: 0.7 * soft, attack: 0.004, decay: 0.12 })
  burst(c, out, 'lowpass', 450, 0.9, { at: t, peak: 0.35 * soft, decay: 0.08 })
}

/** Сыграть звук нажатия выбранного варианта. Ничего не делает при нулевой громкости. */
export function playKey(kind: SoundKind, volume: number, error = false): void {
  if (!(volume > 0)) return
  try {
    const c = audio()
    const master = c.createGain()
    // громкость воспринимается логарифмически — квадрат делает регулятор ровнее
    master.gain.value = 0.35 * volume * volume
    master.connect(c.destination)
    const t = c.currentTime + 0.001
    if (error) playError(c, master, kind, t)
    else playKind(c, master, kind, t)
    setTimeout(() => master.disconnect(), 400)
  } catch {
    /* звук недоступен — молча пропускаем */
  }
}

/** Звук нажатия в окне печати (вызывающий проверяет prefs.sound). */
export function playClick(error = false): void {
  playKey(appearance.sound.kind, appearance.sound.volume, error)
}
