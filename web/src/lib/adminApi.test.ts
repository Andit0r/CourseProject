import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, TOKEN_KEY } from './api'
import { adminApi } from './adminApi'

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

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

type Call = { url: string; method: string; body: unknown; auth: string | null; signal: AbortSignal | null | undefined }

let calls: Call[] = []
let reply: (url: string) => Response

beforeEach(() => {
  calls = []
  reply = () => json(200, {})
  const storage = new MemStorage()
  storage.setItem(TOKEN_KEY, 'tok')
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const headers = (init.headers ?? {}) as Record<string, string>
      calls.push({
        url,
        method: init.method ?? 'GET',
        body: init.body ? JSON.parse(String(init.body)) : undefined,
        auth: headers.Authorization ?? null,
        signal: init.signal,
      })
      return reply(url)
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function failure(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p
  } catch (e) {
    return e as ApiError
  }
  throw new Error('ожидалась ошибка')
}

describe('adminApi: адреса, методы, тела', () => {
  it('сводка — GET с Bearer', async () => {
    reply = () => json(200, { users: 3, flaggedResults: 1 })
    const s = await adminApi.stats()
    expect(s.users).toBe(3)
    expect(calls[0]).toMatchObject({ url: '/api/admin/stats', method: 'GET', auth: 'Bearer tok' })
  })

  it('пользователи: поиск и страница; пустой q не уходит; странный ответ нормализуется', async () => {
    reply = () => json(200, { items: [{ id: 1, username: 'ivan' }], total: 41 })
    const r = await adminApi.users({ q: 'iv an', page: 3, pageSize: 20 })
    expect(calls[0].url).toBe('/api/admin/users?q=iv%20an&page=3&pageSize=20')
    expect(r.total).toBe(41)
    expect(r.items).toHaveLength(1)

    reply = () => json(200, null)
    const empty = await adminApi.users({ q: '' })
    expect(calls[1].url).toBe('/api/admin/users?page=1&pageSize=20')
    expect(empty).toEqual({ items: [], total: 0 })
  })

  it('блокировка, разблокировка, роль', async () => {
    reply = () => json(200, { id: 7, isBlocked: true })
    expect((await adminApi.setBlocked(7, true)).isBlocked).toBe(true)
    await adminApi.setBlocked(7, false)
    reply = () => json(200, { id: 7, role: 'Admin' })
    await adminApi.setRole(7, 'Admin')
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'POST /api/admin/users/7/block',
      'POST /api/admin/users/7/unblock',
      'PUT /api/admin/users/7/role',
    ])
    expect(calls[2].body).toEqual({ role: 'Admin' })
  })

  it('результаты пользователя и подозрительные — take ограничен 1..100', async () => {
    reply = () => json(200, [{ id: 1 }])
    expect(await adminApi.userResults(5)).toHaveLength(1)
    await adminApi.suspicious(500)
    expect(calls[0].url).toBe('/api/admin/users/5/results?take=50')
    expect(calls[1].url).toBe('/api/admin/results/suspicious?take=100')
    reply = () => json(200, { not: 'array' })
    expect(await adminApi.suspicious()).toEqual([])
  })

  it('модерация: exclude / keep / restore', async () => {
    reply = () => json(200, { id: 9, excludedFromLeaderboard: true, reviewed: true })
    const r = await adminApi.moderate(9, 'exclude')
    expect(r.excludedFromLeaderboard).toBe(true)
    await adminApi.moderate(9, 'keep')
    await adminApi.moderate('a/b', 'restore')
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'POST /api/admin/results/9/exclude',
      'POST /api/admin/results/9/keep',
      'POST /api/admin/results/a%2Fb/restore',
    ])
  })

  it('категории: список, создание, правка, удаление (204)', async () => {
    reply = () => json(200, [{ id: 1, name: 'A' }])
    expect(await adminApi.categories()).toHaveLength(1)
    reply = () => json(201, { id: 2 })
    expect((await adminApi.createCategory({ name: 'Код', kind: 'code', language: 'cs' })).id).toBe(2)
    reply = () => json(204)
    await adminApi.updateCategory(2, { name: 'Код C#', kind: 'code', language: 'cs' })
    await expect(adminApi.deleteCategory(2)).resolves.toBeNull()
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'GET /api/admin/categories',
      'POST /api/admin/categories',
      'PUT /api/admin/categories/2',
      'DELETE /api/admin/categories/2',
    ])
    expect(calls[1].body).toEqual({ name: 'Код', kind: 'code', language: 'cs' })
  })

  it('удаление непустой категории: 409 с сообщением сервера', async () => {
    reply = () => json(409, { message: 'В категории есть тексты.' })
    const e = await failure(adminApi.deleteCategory(3))
    expect(e).toBeInstanceOf(ApiError)
    expect(e.status).toBe(409)
    expect(e.message).toBe('В категории есть тексты.')
  })

  it('тексты: фильтры в query, пустые не уходят', async () => {
    reply = () => json(200, { items: [], total: 0 })
    await adminApi.texts({ q: 'for', kind: 'code', language: 'js', categoryId: 4, status: 'draft', page: 2 })
    await adminApi.texts({ q: '', kind: '', language: '', categoryId: '', status: '' })
    expect(calls[0].url).toBe('/api/admin/texts?q=for&categoryId=4&kind=code&language=js&status=draft&page=2&pageSize=20')
    expect(calls[1].url).toBe('/api/admin/texts?page=1&pageSize=20')
  })

  it('тексты: создание, правка, удаление, список', async () => {
    reply = () => json(201, { id: 11 })
    const body = { categoryId: 1, content: 'Длинная цитата для проверки', source: 'Автор', isPublished: true }
    expect((await adminApi.createText(body)).id).toBe(11)
    reply = () => json(204)
    await adminApi.updateText(11, { ...body, isPublished: false })
    await adminApi.deleteText(11)
    reply = () => json(201, { created: 2, skipped: 1 })
    const r = await adminApi.bulkTexts({ categoryId: 1, isPublished: false, items: [{ content: 'кот' }, { content: 'пёс' }] })
    expect(r).toEqual({ created: 2, skipped: 1 })
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'POST /api/admin/texts',
      'PUT /api/admin/texts/11',
      'DELETE /api/admin/texts/11',
      'POST /api/admin/texts/bulk',
    ])
    expect(calls[0].body).toEqual(body)
    expect(calls[1].body).toMatchObject({ isPublished: false })
    expect(calls[3].body).toEqual({ categoryId: 1, isPublished: false, items: [{ content: 'кот' }, { content: 'пёс' }] })
  })

  it('400 — сообщение сервера как есть; 403 и 401 — с кодом', async () => {
    reply = () => json(400, { message: 'Нельзя заблокировать самого себя.' })
    const bad = await failure(adminApi.setBlocked(1, true))
    expect(bad.status).toBe(400)
    expect(bad.message).toBe('Нельзя заблокировать самого себя.')
    reply = () => json(403)
    expect((await failure(adminApi.stats())).status).toBe(403)
    reply = () => json(401)
    expect((await failure(adminApi.categories())).status).toBe(401)
  })

  it('сигнал отмены передаётся в fetch', async () => {
    reply = () => json(200, { items: [], total: 0 })
    const ctrl = new AbortController()
    await adminApi.texts({}, ctrl.signal)
    await adminApi.users({}, ctrl.signal)
    expect(calls[0].signal).toBe(ctrl.signal)
    expect(calls[1].signal).toBe(ctrl.signal)
  })
})
