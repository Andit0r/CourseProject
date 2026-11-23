import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'
import { weakLetters } from './weakWords'

function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('getWeakKeys: клавиши без промахов не возвращаются', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('из трёх элементов, один с нулём ошибок → два', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(200, [
          { key: 'ы', hits: 20, misses: 5, missRate: 0.2 },
          { key: 'о', hits: 30, misses: 0, missRate: 0 },
          { key: 'е', hits: 40, misses: 4, missRate: 0.1 },
        ]),
      ),
    )
    const keys = await api.getWeakKeys(5)
    expect(keys.map((k) => k.key)).toEqual(['ы', 'е'])
  })

  it('пустой ответ → пустой список; weakLetters на коротком списке не ломается', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(200, [])))
    const keys = await api.getWeakKeys(5)
    expect(keys).toEqual([])
    expect(weakLetters(keys, 'ru')).toEqual([])
  })
})
