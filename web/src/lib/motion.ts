// Единый язык движения: короткие (150–300 мс) ease-out переходы только по transform/opacity.
// Svelte-переходы идут через Web Animations, глобальное правило reduced-motion из app.css
// на них не действует — поэтому проверяем медиазапрос здесь и оставляем только смену прозрачности.
import type { TransitionConfig } from 'svelte/transition'

/** cubic-bezier(0.22, 1, 0.36, 1) — та же кривая, что и --ease-out в app.css. */
export function easeOut(t: number): number {
  return bezier(0.22, 1, 0.36, 1)(t)
}

function bezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sx = (s: number) => ((ax * s + bx) * s + cx) * s
  const sy = (s: number) => ((ay * s + by) * s + cy) * s
  const dsx = (s: number) => (3 * ax * s + 2 * bx) * s + cx
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let s = x
    for (let i = 0; i < 8; i++) {
      const d = dsx(s)
      if (Math.abs(d) < 1e-6) break
      const err = sx(s) - x
      if (Math.abs(err) < 1e-5) break
      s -= err / d
    }
    return sy(Math.min(1, Math.max(0, s)))
  }
}

export function prefersReducedMotion(): boolean {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export interface RiseParams {
  /** Сдвиг по X/Y в px в начале появления (или в конце исчезновения). */
  x?: number
  y?: number
  /** Начальный масштаб, например 0.97. */
  scale?: number
  duration?: number
  delay?: number
}

/** Появление/исчезновение: opacity + лёгкий сдвиг/масштаб. При reduced motion — только opacity. */
export function rise(_node: Element, { x = 0, y = 6, scale = 1, duration = 220, delay = 0 }: RiseParams = {}): TransitionConfig {
  if (prefersReducedMotion()) {
    return { duration: Math.min(duration, 120), easing: easeOut, css: (t) => `opacity:${t}` }
  }
  return {
    delay,
    duration,
    easing: easeOut,
    css: (t, u) => {
      const s = 1 - (1 - scale) * u
      return `opacity:${t};transform:translate(${x * u}px,${y * u}px)${s === 1 ? '' : ` scale(${s})`}`
    },
  }
}

/** Только прозрачность. */
export function fadeOnly(_node: Element, { duration = 200, delay = 0 }: { duration?: number; delay?: number } = {}): TransitionConfig {
  const r = prefersReducedMotion()
  return { delay: r ? 0 : delay, duration: r ? Math.min(duration, 120) : duration, easing: easeOut, css: (t) => `opacity:${t}` }
}
