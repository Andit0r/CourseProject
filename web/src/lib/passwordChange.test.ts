import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from './api'
import { hasErrors, validatePasswordChange } from './authForm'

describe('validatePasswordChange', () => {
  it('принимает корректную форму', () => {
    expect(hasErrors(validatePasswordChange({ current: 'oldpass123', next: 'newpass123', repeat: 'newpass123' }))).toBe(false)
  })
  it('отклоняет короткий, несовпадающий и такой же, как текущий', () => {
    expect(validatePasswordChange({ current: 'oldpass123', next: 'short', repeat: 'short' }).next).toBeTruthy()
    expect(validatePasswordChange({ current: 'oldpass123', next: 'newpass123', repeat: 'newpass124' }).repeat).toBeTruthy()
    expect(validatePasswordChange({ current: 'samepass12', next: 'samepass12', repeat: 'samepass12' }).next).toBeTruthy()
  })
})

describe('api.changePassword', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('204 без тела — успех, тело запроса и метод верные', async () => {
    const f = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', f)
    await expect(api.changePassword('a', 'bbbbbbbb')).resolves.toBeUndefined()
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/me/password')
    expect(init.method).toBe('PUT')
    expect(JSON.parse(init.body as string)).toEqual({ currentPassword: 'a', newPassword: 'bbbbbbbb' })
  })

  it('400 отдаёт сообщение сервера', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ message: 'Неверный текущий пароль.' }), { status: 400 }))
    const err = await api.changePassword('a', 'bbbbbbbb').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.message).toBe('Неверный текущий пароль.')
  })
})
