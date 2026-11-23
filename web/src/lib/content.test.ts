import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONTENT_TIMEOUT_MS, FALLBACK_TTL_MS, loadContent, parseItems, peekContent, resetContentCache } from './content'
import { loadCode, loadQuotes, pickItem, pickQuote } from './quotes'
import { makeWords } from './texts'
import { makeWeakText } from './weakWords'
import { acceptServerWords, getWords, refreshWords, resetWordBank } from './wordBank.svelte'
import { WORDS } from './words'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  resetContentCache()
  resetWordBank()
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const serverWords = (n: number, prefix = 'сл') => Array.from({ length: n }, (_, i) => `${prefix}${String.fromCharCode(1072 + (i % 26))}${i}`)

describe('loadContent', () => {
  it('успешный ответ API: берём серверные элементы, запрос без токена и с нужными параметрами', async () => {
    fetchMock.mockResolvedValue(json({ items: [{ t: 'Привет', s: 'Автор' }, { t: 'Мир', s: null }] }))
    const items = await loadContent('quotes', 'ru')
    expect(items).toEqual([{ t: 'Привет', s: 'Автор' }, { t: 'Мир', s: null }])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/content?kind=quotes&language=ru')
    expect(init.headers.Authorization).toBeUndefined()
  })

  it('пустой items → запасной вариант (встроенные цитаты)', async () => {
    fetchMock.mockResolvedValue(json({ items: [] }))
    const items = await loadContent('quotes', 'en')
    expect(items.length).toBeGreaterThan(10)
    expect(items.every((i) => typeof i.t === 'string' && i.t.length > 0)).toBe(true)
  })

  it('words: запасной вариант — WORDS в виде { t, s: null }', async () => {
    fetchMock.mockResolvedValue(json({ items: [] }))
    const items = await loadContent('words', 'ru')
    expect(items).toHaveLength(WORDS.ru.length)
    expect(items[0]).toEqual({ t: WORDS.ru[0], s: null })
  })

  it('код: запасной вариант из встроенных файлов', async () => {
    fetchMock.mockResolvedValue(json({ items: [] }))
    const items = await loadContent('code', 'py')
    expect(items.length).toBeGreaterThan(10)
  })

  it('статус 500 → запасной вариант без ошибки', async () => {
    fetchMock.mockResolvedValue(json({ message: 'boom' }, 500))
    await expect(loadContent('quotes', 'ru')).resolves.not.toHaveLength(0)
  })

  it('сетевая ошибка → запасной вариант', async () => {
    fetchMock.mockRejectedValue(new TypeError('network'))
    await expect(loadContent('code', 'js')).resolves.not.toHaveLength(0)
  })

  it('не JSON в ответе → запасной вариант', async () => {
    fetchMock.mockResolvedValue(new Response('<html>', { status: 200 }))
    await expect(loadContent('quotes', 'ru')).resolves.not.toHaveLength(0)
  })

  it('таймаут 4 с: запрос отменяется, берётся запасной вариант', async () => {
    vi.useFakeTimers()
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_res, rej) => init.signal!.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')))),
    )
    const p = loadContent('quotes', 'ru')
    await vi.advanceTimersByTimeAsync(CONTENT_TIMEOUT_MS + 10)
    const items = await p
    expect(items.length).toBeGreaterThan(10)
  })

  it('невалидная форма → запасной вариант', async () => {
    for (const body of [null, {}, { items: 'x' }, { items: {} }, [], { items: [null, 1, 'a', {}, { t: '' }, { t: '  ' }, { t: 5 }] }]) {
      resetContentCache()
      fetchMock.mockResolvedValue(json(body))
      const items = await loadContent('quotes', 'ru')
      expect(items.length).toBeGreaterThan(10)
    }
  })

  it('смешанные элементы: невалидные отфильтрованы, s приводится к string|null', async () => {
    fetchMock.mockResolvedValue(
      json({ items: [{ t: 'a', s: 'x' }, null, { t: '' }, { t: 'b' }, { t: 'c', s: 7 }, 'z', { t: 'd', s: '' }] }),
    )
    expect(await loadContent('quotes', 'ru')).toEqual([
      { t: 'a', s: 'x' },
      { t: 'b', s: null },
      { t: 'c', s: null },
      { t: 'd', s: null },
    ])
    expect(parseItems(undefined)).toEqual([])
  })

  it('кэш: успешный ответ API живёт всю сессию', async () => {
    vi.useFakeTimers()
    fetchMock.mockResolvedValue(json({ items: [{ t: 'a', s: null }] }))
    await loadContent('quotes', 'ru')
    await vi.advanceTimersByTimeAsync(FALLBACK_TTL_MS * 10)
    await loadContent('quotes', 'ru')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await loadContent('quotes', 'en') // другой ключ — другой запрос
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('кэш: запасной вариант живёт 60 с, потом API пробуем снова', async () => {
    vi.useFakeTimers()
    fetchMock.mockResolvedValue(json({}, 500))
    await loadContent('quotes', 'ru')
    await loadContent('quotes', 'ru')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(FALLBACK_TTL_MS - 1000)
    await loadContent('quotes', 'ru')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(2000)
    fetchMock.mockResolvedValue(json({ items: [{ t: 'новая', s: null }] }))
    expect(await loadContent('quotes', 'ru')).toEqual([{ t: 'новая', s: null }])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('параллельные вызовы делят один Promise и один запрос', async () => {
    fetchMock.mockResolvedValue(json({ items: [{ t: 'a', s: null }] }))
    const a = loadContent('code', 'cs')
    const b = loadContent('code', 'cs')
    expect(a).toBe(b)
    await Promise.all([a, b])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('словарь слов (wordBank)', () => {
  it('по умолчанию — встроенный', () => {
    expect(getWords('ru')).toBe(WORDS.ru)
    expect(getWords('en')).toBe(WORDS.en)
  })

  it('≥ 50 валидных слов подменяют словарь только своего языка', async () => {
    const words = serverWords(60)
    fetchMock.mockResolvedValue(json({ items: words.map((t) => ({ t, s: null })) }))
    await refreshWords('ru')
    expect(getWords('ru')).toEqual(words)
    expect(getWords('en')).toBe(WORDS.en)
  })

  it('меньше 50 слов — остаётся встроенный', async () => {
    fetchMock.mockResolvedValue(json({ items: serverWords(49).map((t) => ({ t, s: null })) }))
    await refreshWords('ru')
    expect(getWords('ru')).toBe(WORDS.ru)
  })

  it('невалидные слова отбрасываются; если после этого < 50 — встроенный', async () => {
    const bad = ['Слово', 'два слова', '', 'a'.repeat(31), 'таб\tи']
    expect(acceptServerWords([...serverWords(49), ...bad])).toBeNull()
    const ok = acceptServerWords([...serverWords(50), ...bad, 'a'.repeat(30)])
    expect(ok).toHaveLength(51)
    expect(ok!.every((w) => w === w.toLowerCase() && !/\s/.test(w) && w.length <= 30)).toBe(true)
    fetchMock.mockResolvedValue(json({ items: [...serverWords(30), ...bad].map((t) => ({ t, s: null })) }))
    await refreshWords('en')
    expect(getWords('en')).toBe(WORDS.en)
  })

  it('отказ сервера не бросает и не меняет словарь', async () => {
    fetchMock.mockRejectedValue(new Error('x'))
    await expect(refreshWords('ru')).resolves.toBeUndefined()
    expect(getWords('ru')).toBe(WORDS.ru)
  })

  it('makeWords берёт слова из серверного словаря; явный список имеет приоритет', async () => {
    const words = serverWords(60)
    fetchMock.mockResolvedValue(json({ items: words.map((t) => ({ t, s: null })) }))
    await refreshWords('ru')
    const set = new Set(words)
    const out = makeWords('ru', 100).split(' ')
    expect(out).toHaveLength(100)
    expect(out.every((w) => set.has(w))).toBe(true)
    // уже собранный текст не меняется, снимок словаря прошлого забега остаётся прежним
    expect(makeWords('ru', 5, () => 0, ['а', 'б', 'в'])).toBe('а б а б а')
    expect(makeWeakText(getWords('ru'), [{ key: 'с', hits: 1, misses: 1, missRate: 1 }], 5).split(' ')).toHaveLength(5)
  })
})

describe('цитаты и код из API', () => {
  it('loadQuotes: серверные цитаты нормализуются и доходят до выбора по длине', async () => {
    fetchMock.mockResolvedValue(
      json({ items: [{ t: 'Он сказал — «да»…', s: 'Автор' }, { t: 'x'.repeat(200), s: null }, { t: '   ', s: null }] }),
    )
    const items = await loadQuotes('ru')
    expect(items).toEqual([
      { t: 'Он сказал - "да"...', s: 'Автор' },
      { t: 'x'.repeat(200), s: '' },
    ])
    expect(pickQuote(items, 'short', null, () => 0)?.s).toBe('Автор')
    expect(pickQuote(items, 'medium', null, () => 0)?.t).toBe('x'.repeat(200))
  })

  it('loadCode: нормализация, не-ASCII сниппеты пропускаются', async () => {
    fetchMock.mockResolvedValue(
      json({
        items: [
          { t: 'let a = 1;   \r\n\tlet b = 2;\n\n', s: 'site' },
          { t: 'const имя = 1;', s: 'site' },
          { t: 'SELECT 1;', s: null },
        ],
      }),
    )
    const items = await loadCode('js')
    expect(items).toEqual([
      { t: 'let a = 1;\n  let b = 2;', s: 'site' },
      { t: 'SELECT 1;', s: '' },
    ])
    expect(pickItem(items, 'SELECT 1;', () => 0)?.t).toBe('let a = 1;\n  let b = 2;')
  })

  it('loadQuotes при отказе сервера отдаёт встроенные цитаты', async () => {
    fetchMock.mockRejectedValue(new Error('down'))
    expect((await loadQuotes('en')).length).toBeGreaterThan(10)
  })
})

describe('peekContent и гонки переключения языка', () => {
  it('до загрузки null, после — готовый список без запросов (мгновенный кэш)', async () => {
    fetchMock.mockResolvedValue(json({ items: [{ t: 'a', s: null }] }))
    expect(peekContent('code', 'js')).toBeNull()
    const p = loadContent('code', 'js')
    expect(peekContent('code', 'js')).toBeNull() // ещё грузится
    await p
    expect(peekContent('code', 'js')).toEqual([{ t: 'a', s: null }])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(peekContent('code', 'py')).toBeNull()
  })

  it('запасной вариант виден через peek 60 с, потом null', async () => {
    vi.useFakeTimers()
    fetchMock.mockResolvedValue(json({}, 500))
    await loadContent('quotes', 'ru')
    expect(peekContent('quotes', 'ru')).not.toBeNull()
    await vi.advanceTimersByTimeAsync(FALLBACK_TTL_MS + 1)
    expect(peekContent('quotes', 'ru')).toBeNull()
  })

  it('быстрое двойное переключение: каждый ключ получает свой ответ, даже если приходят вразнос', async () => {
    const resolvers: Record<string, (r: Response) => void> = {}
    fetchMock.mockImplementation(
      (url: string) => new Promise<Response>((res) => (resolvers[new URL(url, 'http://x').searchParams.get('language')!] = res)),
    )
    const cs = loadContent('code', 'cs')
    const js = loadContent('code', 'js')
    resolvers.js(json({ items: [{ t: 'JS', s: null }] }))
    resolvers.cs(json({ items: [{ t: 'CS', s: null }] }))
    // устаревший (cs) пришёл позже актуального (js) — данные не перепутаны; отбрасывает его счётчик в App
    expect(await js).toEqual([{ t: 'JS', s: null }])
    expect(await cs).toEqual([{ t: 'CS', s: null }])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
