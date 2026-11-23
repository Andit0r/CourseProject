import { describe, expect, it } from 'vitest'
import { radioStep } from './themeRadio'

describe('radioStep', () => {
  it('стрелки идут по кругу, Home/End — к краям', () => {
    expect(radioStep('ArrowRight', 0, 3)).toBe(1)
    expect(radioStep('ArrowDown', 2, 3)).toBe(0)
    expect(radioStep('ArrowLeft', 0, 3)).toBe(2)
    expect(radioStep('ArrowUp', 1, 3)).toBe(0)
    expect(radioStep('Home', 2, 3)).toBe(0)
    expect(radioStep('End', 0, 3)).toBe(2)
  })
  it('прочие клавиши и пустая группа — null', () => {
    expect(radioStep('Enter', 0, 3)).toBeNull()
    expect(radioStep('ArrowRight', 0, 0)).toBeNull()
  })
})
