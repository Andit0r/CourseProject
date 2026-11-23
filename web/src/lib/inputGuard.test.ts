import { describe, expect, it } from 'vitest'
import { compositionStepOk, isClipboardShortcut, shouldAcceptInput } from './inputGuard'

describe('inputGuard', () => {
  it('отбрасывает вставку, перетаскивание и insertText длиннее одного символа', () => {
    expect(shouldAcceptInput('insertText', 'д')).toBe(true)
    expect(shouldAcceptInput('deleteContentBackward', null)).toBe(true)
    expect(shouldAcceptInput('insertText', 'привет')).toBe(false)
    expect(shouldAcceptInput('insertFromPaste', 'п')).toBe(false)
    expect(shouldAcceptInput('insertFromDrop', 'п')).toBe(false)
    expect(shouldAcceptInput('insertReplacementText', 'п')).toBe(false)
  })

  it('composition растёт по 1–2 символа, скачок отбрасывается', () => {
    expect(compositionStepOk('пр', 'при')).toBe(true)
    expect(compositionStepOk('', 'あい')).toBe(true)
    expect(compositionStepOk('при', 'пр')).toBe(true)
    expect(compositionStepOk('пр', 'привет')).toBe(false)
  })

  it('ловит горячие клавиши буфера обмена в любой раскладке, но не AltGr и не Ctrl+Backspace', () => {
    const k = (key: string, code: string, m: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }>) => ({
      key, code, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...m,
    })
    expect(isClipboardShortcut(k('м', 'KeyV', { ctrlKey: true }))).toBe(true)
    expect(isClipboardShortcut(k('v', 'KeyV', { metaKey: true }))).toBe(true)
    expect(isClipboardShortcut(k('Insert', 'Insert', { shiftKey: true }))).toBe(true)
    expect(isClipboardShortcut(k('Backspace', 'Backspace', { ctrlKey: true }))).toBe(false)
    expect(isClipboardShortcut(k('@', 'KeyV', { ctrlKey: true, altKey: true }))).toBe(false)
  })
})
