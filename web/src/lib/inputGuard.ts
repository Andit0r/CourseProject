// Защита ввода от вставки целевого текста (антиспам на клиенте): чистые правила без DOM.

/** inputType, которые подают текст целиком (буфер обмена, перетаскивание, автозамена) — всегда отбрасываем. */
const BLOCKED_INPUT_TYPES = new Set([
  'insertFromPaste',
  'insertFromPasteAsQuotation',
  'insertFromDrop',
  'insertFromYank',
  'insertReplacementText',
  'insertTranspose',
  'deleteByCut',
  'deleteByDrag',
])

/** inputType, которые обрабатываем как служебные клавиши (без data). */
const EDIT_INPUT_TYPES = new Set(['deleteContentBackward', 'deleteWordBackward', 'insertLineBreak', 'insertParagraph'])

/** Composition (IME, мобильные клавиатуры): за одно обновление слово может вырасти не больше чем на столько символов. */
export const MAX_COMPOSITION_STEP = 2

const len = (s: string | null | undefined) => [...(s ?? '')].length

/**
 * Можно ли засчитать событие beforeinput (insertCompositionText сюда не попадает —
 * composition проверяется по шагам через compositionStepOk).
 * insertText принимается строго по одному символу: больше за раз — это вставка/автозамена.
 */
export function shouldAcceptInput(inputType: string, data: string | null): boolean {
  if (BLOCKED_INPUT_TYPES.has(inputType)) return false
  if (EDIT_INPUT_TYPES.has(inputType)) return true
  if (inputType === 'insertText') return len(data) === 1
  return false
}

/** Шаг composition (compositionupdate/compositionend): строка выросла не больше чем на MAX_COMPOSITION_STEP. */
export function compositionStepOk(prev: string, next: string | null): boolean {
  return len(next) - len(prev) <= MAX_COMPOSITION_STEP
}

/**
 * Горячие клавиши буфера обмена и выделения: Ctrl/Cmd+V/C/X/A, Shift+Insert, Ctrl+Insert.
 * Смотрим и на key, и на code — чтобы сочетания работали в русской раскладке (Ctrl+М = Ctrl+V).
 */
export function isClipboardShortcut(e: { key: string; code?: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey?: boolean }): boolean {
  if (e.key === 'Insert' || e.code === 'Insert') return e.shiftKey || e.ctrlKey
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return false
  const k = e.key.toLowerCase()
  return ['v', 'c', 'x', 'a'].includes(k) || ['KeyV', 'KeyC', 'KeyX', 'KeyA'].includes(e.code ?? '')
}
