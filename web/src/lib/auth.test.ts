import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, errorMessage, getToken, request, setToken, TOKEN_KEY } from './api'
import { validateAuth, hasErrors, isEmailLike, conflictField } from './authForm'
import { keyStats, type Keystroke, type RunSummary } from './metrics'
import { buildResultPayload } from './results'
import { TypingSession } from './typing.svelte'

// ---- localStorage для node-окружения ----
class MemStorage {
  private m = new Map<string, string>()
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v))
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
  clear() {
    this.m.clear()
  }
}

async function failure(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p
  } catch (e) {
    return e as ApiError
  }
  throw new Error('ожидалась ошибка')
}

function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('validateAuth', () => {
  const ok = { username: 'ivan', email: 'ivan@example.com', password: 'secret123', confirm: 'secret123' }

  it('корректная регистрация и вход без ошибок', () => {
    expect(hasErrors(validateAuth('register', ok))).toBe(false)
    expect(hasErrors(validateAuth('login', { ...ok, confirm: '' }))).toBe(false)
  })
  it('логин: 3–24 символа после обрезки пробелов', () => {
    expect(validateAuth('register', { ...ok, username: '' }).username).toBe('Введите логин.')
    expect(validateAuth('register', { ...ok, username: '  ab  ' }).username).toMatch(/не короче 3/)
    expect(validateAuth('register', { ...ok, username: 'abc' }).username).toBeUndefined()
    expect(validateAuth('register', { ...ok, username: 'a'.repeat(24) }).username).toBeUndefined()
    expect(validateAuth('register', { ...ok, username: 'a'.repeat(25) }).username).toMatch(/не длиннее 24/)
  })
  it('пароль от 8 символов при регистрации', () => {
    expect(validateAuth('register', { ...ok, password: '1234567', confirm: '1234567' }).password).toMatch(/не короче 8/)
    expect(validateAuth('register', { ...ok, password: '12345678', confirm: '12345678' }).password).toBeUndefined()
  })
  it('повтор пароля должен совпадать', () => {
    expect(validateAuth('register', { ...ok, confirm: '' }).confirm).toBe('Повторите пароль.')
    expect(validateAuth('register', { ...ok, confirm: 'secret124' }).confirm).toBe('Пароли не совпадают.')
  })
  it('email при регистрации: обязателен, обрезка пробелов, до 254 символов, формат', () => {
    expect(validateAuth('register', { ...ok, email: '' }).email).toBe('Введите email.')
    expect(validateAuth('register', { ...ok, email: '   ' }).email).toBe('Введите email.')
    expect(validateAuth('register', { ...ok, email: '  ivan@example.com  ' }).email).toBeUndefined()
    expect(validateAuth('register', { ...ok, email: 'a@b.c' }).email).toBeUndefined()
    const long = 'a'.repeat(250) + '@b.ru'
    expect(validateAuth('register', { ...ok, email: long }).email).toMatch(/не длиннее 254/)
    for (const bad of ['ivan', 'ivan@', '@example.com', 'ivan@example', 'iv an@example.com', 'a@b@c.ru', 'ivan@example.']) {
      expect(validateAuth('register', { ...ok, email: bad }).email, bad).toBeDefined()
    }
    expect(isEmailLike('first.last@sub.example.org')).toBe(true)
  })
  it('вход: email не нужен', () => {
    expect(validateAuth('login', { ...ok, email: '' }).email).toBeUndefined()
  })
  it('conflictField: к какому полю относится 409', () => {
    expect(conflictField('Этот логин уже занят.')).toBe('username')
    expect(conflictField('Эта почта уже используется.')).toBe('email')
    expect(conflictField('Email taken')).toBe('email')
    expect(conflictField('Нет связи с сервером.')).toBeNull()
  })
  it('вход: только обязательность полей, длины не проверяются', () => {
    const e = validateAuth('login', { username: '', email: '', password: '', confirm: 'x' })
    expect(e.username).toBe('Введите логин.')
    expect(e.password).toBe('Введите пароль.')
    expect(e.confirm).toBeUndefined()
    expect(hasErrors(validateAuth('login', { username: 'ab', email: '', password: '1', confirm: '' }))).toBe(false)
  })
})

describe('keyStats', () => {
  it('группирует по ожидаемому символу в нижнем регистре, пропускает пробел', () => {
    const keys: Keystroke[] = [
      { t: 0, ok: true, ch: 'А' },
      { t: 1, ok: false, ch: 'а' },
      { t: 2, ok: true, ch: 'а' },
      { t: 3, ok: true, ch: ' ' },
      { t: 4, ok: false, ch: ' ' },
      { t: 5, ok: false, ch: 'б' },
      { t: 6, ok: true }, // без ch — пропускается
    ]
    expect(keyStats(keys)).toEqual([
      { key: 'а', hits: 2, misses: 1 },
      { key: 'б', hits: 0, misses: 1 },
    ])
  })
  it('не больше limit записей, самые частые — первыми', () => {
    const keys: Keystroke[] = []
    for (let i = 0; i < 150; i++) {
      const ch = String.fromCharCode(0x4e00 + i)
      for (let j = 0; j <= i % 3; j++) keys.push({ t: 0, ok: true, ch })
    }
    const s = keyStats(keys, 100)
    expect(s).toHaveLength(100)
    expect(s[0].hits).toBe(3)
    expect(s[99].hits).toBeGreaterThanOrEqual(2)
  })
  it('TypingSession запоминает ожидаемый символ каждого нажатия', () => {
    const s = new TypingSession('Ab c', { kind: 'words', count: 2 })
    s.handleKey('a', 0) // ошибка: ожидалась «A»
    s.handleKey('Backspace', 10)
    s.handleKey('A', 20)
    s.handleKey('b', 30)
    s.handleKey(' ', 40)
    s.handleKey('x', 50) // ошибка на «c», забег закончен
    expect(s.keys.map((k) => k.ch)).toEqual(['A', 'A', 'b', ' ', 'c'])
    expect(keyStats(s.keys)).toEqual([
      { key: 'a', hits: 1, misses: 1 },
      { key: 'b', hits: 1, misses: 0 },
      { key: 'c', hits: 0, misses: 1 },
    ])
  })
})

describe('buildResultPayload', () => {
  const summary: RunSummary = {
    wpm: 52.345,
    cpm: 261.725,
    accuracy: 97.5,
    errors: 3,
    consistency: 81.111,
    durationMs: 12_400,
    series: [],
  }
  const keys: Keystroke[] = [{ t: 0, ok: true, ch: 'к' }]

  it('«Время»: длительность — заданная', () => {
    const p = buildResultPayload({ kind: 'time', seconds: 30 }, 'ru', summary, keys)
    expect(p).toEqual({
      mode: 'time',
      language: 'ru',
      durationSec: 30,
      wpm: 52.35,
      cpm: 261.73,
      accuracy: 97.5,
      errors: 3,
      consistency: 81.11,
      keyStats: [{ key: 'к', hits: 1, misses: 0 }],
    })
  })
  it('«Слова»: длительность — фактическая, не меньше 1 с', () => {
    expect(buildResultPayload({ kind: 'words', count: 10 }, 'en', summary, keys).durationSec).toBe(12)
    expect(buildResultPayload({ kind: 'words', count: 10 }, 'en', { ...summary, durationMs: 200 }, keys).durationSec).toBe(1)
  })
})

describe('API-клиент', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', new MemStorage())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('errorMessage: русские сообщения по кодам', () => {
    expect(errorMessage(0)).toMatch(/Нет связи/)
    expect(errorMessage(401, 'Invalid credentials', 'login')).toBe('Неверный логин или пароль.')
    expect(errorMessage(401, null, 'session')).toMatch(/Сессия истекла/)
    expect(errorMessage(403, 'User is banned')).toBe('Аккаунт заблокирован.')
    expect(errorMessage(409, 'Username taken')).toBe('Этот логин уже занят.')
    expect(errorMessage(409, 'Email already registered')).toBe('Эта почта уже используется.')
    expect(errorMessage(409, 'Эта почта уже используется.')).toBe('Эта почта уже используется.')
    expect(errorMessage(400, 'Логин содержит недопустимые символы')).toBe('Логин содержит недопустимые символы')
    expect(errorMessage(400, 'Bad request')).toBe('Проверьте введённые данные.')
    expect(errorMessage(502)).toMatch(/Сервер временно недоступен/)
    expect(errorMessage(418)).toMatch(/код 418/)
  })

  it('токен: хранение и сбой хранилища не роняют приложение', () => {
    setToken('abc')
    expect(localStorage.getItem(TOKEN_KEY)).toBe('abc')
    expect(getToken()).toBe('abc')
    setToken(null)
    expect(getToken()).toBeNull()
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
      removeItem: () => {
        throw new Error('denied')
      },
    })
    expect(getToken()).toBeNull()
    expect(() => setToken('x')).not.toThrow()
  })

  it('успешный вход: POST /api/auth/login с JSON-телом', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { token: 't1', username: 'ivan', role: 'user' }))
    vi.stubGlobal('fetch', fetchMock)
    const r = await api.login('ivan', 'secret123')
    expect(r).toEqual({ token: 't1', username: 'ivan', role: 'user' })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/auth/login')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({ username: 'ivan', password: 'secret123' })
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined()
  })

  it('регистрация: POST /api/auth/register с username, email, password', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { token: 't2', username: 'ivan', role: 'user' }))
    vi.stubGlobal('fetch', fetchMock)
    await api.register('ivan', 'ivan@example.com', 'secret123')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/auth/register')
    expect(JSON.parse(init.body as string)).toEqual({ username: 'ivan', email: 'ivan@example.com', password: 'secret123' })
  })

  it('409 с русским сообщением сервера показывается как есть', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(409, { message: 'Эта почта уже используется.' })))
    const err = await failure(api.register('ivan', 'ivan@example.com', 'secret123'))
    expect(err.message).toBe('Эта почта уже используется.')
  })

  it('401 при входе → ApiError с понятным сообщением', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(401, { message: 'Invalid password' })))
    const err = await failure(api.login('ivan', 'bad'))
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(401)
    expect(err.message).toBe('Неверный логин или пароль.')
  })

  it('409 при регистрации и тело без JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Conflict', { status: 409 })))
    const err = await failure(api.register('ivan', 'ivan@example.com', 'secret123'))
    expect(err.status).toBe(409)
    expect(err.message).toBe('Этот логин уже занят.')
  })

  it('сеть недоступна → status 0', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )
    const err = await failure(request('/me'))
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(0)
    expect(err.message).toMatch(/Нет связи/)
  })

  it('запросы с auth подставляют Bearer-токен', async () => {
    setToken('tok')
    const fetchMock = vi.fn(async () => jsonResponse(201, { id: 7 }))
    vi.stubGlobal('fetch', fetchMock)
    const r = await api.saveResult(
      buildResultPayload({ kind: 'time', seconds: 15 }, 'ru', { wpm: 1, cpm: 5, accuracy: 100, errors: 0, consistency: 100, durationMs: 15000, series: [] }, []),
    )
    expect(r).toEqual({ id: 7 })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/results')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok')
  })
})

describe('auth: restore / login / logout', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', new MemStorage())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('restore: валидный токен → пользователь из /api/me', async () => {
    const { auth, restore, logout } = await import('./auth.svelte')
    setToken('good')
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(200, { username: 'ivan', role: 'user' })))
    await restore()
    expect(auth.user).toEqual({ username: 'ivan', role: 'user' })
    logout()
    expect(auth.user).toBeNull()
    expect(getToken()).toBeNull()
  })

  it('restore: 401/403 → разлогинить и стереть токен', async () => {
    const { auth, restore } = await import('./auth.svelte')
    for (const status of [401, 403]) {
      setToken('bad')
      vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(status, { message: 'nope' })))
      await restore()
      expect(auth.user).toBeNull()
      expect(auth.token).toBeNull()
      expect(getToken()).toBeNull()
    }
  })

  it('restore: сервер недоступен → токен сохраняется', async () => {
    const { auth, restore, logout } = await import('./auth.svelte')
    setToken('keep')
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(503)))
    await restore()
    expect(auth.user).toBeNull()
    expect(getToken()).toBe('keep')
    logout()
  })

  it('login сохраняет токен и пользователя; ошибка не меняет состояние', async () => {
    const { auth, login, logout } = await import('./auth.svelte')
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(200, { token: 'T', username: 'ivan', role: 'admin' })))
    await login('ivan', 'secret123')
    expect(auth.user).toEqual({ username: 'ivan', role: 'admin' })
    expect(getToken()).toBe('T')
    logout()
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(403, { message: 'banned' })))
    await expect(login('ivan', 'secret123')).rejects.toMatchObject({ status: 403 })
    expect(auth.user).toBeNull()
  })
})

describe('motion.easeOut', () => {
  it('кривая (0.22, 1, 0.36, 1): от 0 до 1, монотонная, быстрый старт', async () => {
    const { easeOut } = await import('./motion')
    expect(easeOut(0)).toBe(0)
    expect(easeOut(1)).toBe(1)
    let prev = 0
    for (let i = 1; i <= 20; i++) {
      const v = easeOut(i / 20)
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9)
      prev = v
    }
    expect(easeOut(0.5)).toBeGreaterThan(0.85)
  })
})
