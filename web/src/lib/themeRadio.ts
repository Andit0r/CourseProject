// Клавиатурная навигация по радиогруппе (стрелки, Home/End) с «блуждающим» tabindex.

/** Индекс следующего элемента для клавиши или null, если клавиша не навигационная. */
export function radioStep(key: string, index: number, count: number): number | null {
  if (count <= 0) return null
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (index + 1) % count
    case 'ArrowLeft':
    case 'ArrowUp':
      return (index - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}

/**
 * Обработчик keydown для контейнера с role="radiogroup": выбирает соседний вариант и
 * переводит на него фокус. Элементы-варианты должны иметь role="radio".
 */
export function radioKeydown<T>(e: KeyboardEvent, ids: readonly T[], current: T, select: (id: T) => void): void {
  const next = radioStep(e.key, Math.max(0, ids.indexOf(current)), ids.length)
  if (next === null) return
  e.preventDefault()
  select(ids[next])
  const group = e.currentTarget as HTMLElement
  queueMicrotask(() => group.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus())
}
