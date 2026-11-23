import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, setToken, type LeaderboardEntry } from './api'
import { hashFor, pageFromHash } from './route'
import {
  chartScale,
  dayTitle,
  fillDays,
  formatPct,
  formatPractice,
  formatWpm,
  isMe,
  latestFilled,
  leaderboardModeLabel,
  localDateKey,
  meOutside,
  memberSince,
  relativeDay,
  resultModeLabel,
  runsCount,
  trainingsCount,
} from './stats'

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
}

function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('fillDays', () => {
  const today = new Date(2026, 9, 22, 15, 30) // 22 окт 2026, локально

  it('ровно 14 дней, от старого к сегодняшнему, пропуски — нулями', () => {
    const days = fillDays(
      [
        { date: '2026-10-22', avgWpm: 80, count: 3 },
        { date: '2026-10-15', avgWpm: 70, count: 1 },
      ],
      today,
    )
    expect(days).toHaveLength(14)
    expect(days[0].date).toBe('2026-10-09')
    expect(days[13]).toEqual({ date: '2026-10-22', avgWpm: 80, count: 3, empty: false })
    expect(days[6]).toEqual({ date: '2026-10-15', avgWpm: 70, count: 1, empty: false })
    expect(days[7]).toEqual({ date: '2026-10-16', avgWpm: 0, count: 0, empty: true })
    expect(days.filter((d) => !d.empty)).toHaveLength(2)
  })

  it('отбрасывает дни вне окна и записи с count 0', () => {
    const days = fillDays(
      [
        { date: '2026-10-01', avgWpm: 99, count: 5 },
        { date: '2026-10-20', avgWpm: 50, count: 0 },
      ],
      today,
    )
    expect(days.every((d) => d.empty)).toBe(true)
  })

  it('переход через месяц и год', () => {
    const days = fillDays([], new Date(2026, 0, 3))
    expect(days[0].date).toBe('2025-12-21')
    expect(days[13].date).toBe('2026-01-03')
  })

  it('latestFilled — самый свежий день с данными', () => {
    const days = fillDays([{ date: '2026-10-20', avgWpm: 50, count: 2 }], today)
    expect(latestFilled(days)).toBe(11)
    expect(latestFilled(fillDays([], today))).toBe(-1)
  })

  it('localDateKey — локальная дата', () => {
    expect(localDateKey(new Date(2026, 2, 5, 23, 59))).toBe('2026-03-05')
  })
})

describe('chartScale', () => {
  it('круглый максимум с запасом, три подписи', () => {
    expect(chartScale([82, 90])).toEqual({ max: 100, ticks: [0, 50, 100] })
    expect(chartScale([0, 0])).toEqual({ max: 20, ticks: [0, 10, 20] })
    expect(chartScale([130]).max).toBe(150)
    expect(chartScale([]).max).toBeGreaterThan(0)
  })
})

describe('форматирование', () => {
  it('formatPractice', () => {
    expect(formatPractice(14 * 3600 + 20 * 60 + 59)).toBe('14 ч 20 м')
    expect(formatPractice(3600)).toBe('1 ч 0 м')
    expect(formatPractice(20 * 60)).toBe('20 м')
    expect(formatPractice(59)).toBe('0 м')
    expect(formatPractice(0)).toBe('0 м')
    expect(formatPractice(-5)).toBe('0 м')
    expect(formatPractice(Number.NaN)).toBe('0 м')
  })

  it('formatPct / formatWpm', () => {
    expect(formatPct(97.04)).toBe('97,0%')
    expect(formatPct(96.75, 0)).toBe('97%')
    expect(formatWpm(85.6)).toBe('86')
    expect(formatWpm(Number.NaN)).toBe('0')
  })

  it('склонения', () => {
    expect(trainingsCount(1)).toBe('1 тренировка')
    expect(trainingsCount(3)).toBe('3 тренировки')
    expect(trainingsCount(312)).toBe('312 тренировок')
    expect(runsCount(2)).toBe('2 забега')
    expect(runsCount(11)).toBe('11 забегов')
  })
})

describe('подписи режимов', () => {
  it('история тренировок', () => {
    expect(resultModeLabel('time', 'ru', 60)).toBe('Время 60 с · русский')
    expect(resultModeLabel('words', 'en', 42)).toBe('Слова · английский')
    expect(resultModeLabel('quotes', 'ru', 30)).toBe('Цитаты · русский')
    expect(resultModeLabel('code', 'cs', 30)).toBe('Код · C#')
    expect(resultModeLabel('code', 'js', 30)).toBe('Код · JavaScript')
    expect(resultModeLabel('code', 'sql', 30)).toBe('Код · SQL')
    expect(resultModeLabel('code', 'py', 30)).toBe('Код · Python')
    expect(resultModeLabel('errors', 'ru', 30)).toBe('Работа над ошибками · русский')
  })

  it('рейтинг', () => {
    expect(leaderboardModeLabel('time', 60)).toBe('Время 60')
    expect(leaderboardModeLabel('words', 25)).toBe('Слова')
    expect(leaderboardModeLabel('quotes', 25)).toBe('Цитаты')
  })
})

describe('даты', () => {
  const now = new Date(2026, 9, 22, 10, 0)

  it('relativeDay: сегодня, вчера, «19 окт», другой год', () => {
    expect(relativeDay(new Date(2026, 9, 22, 0, 5).toISOString(), now)).toBe('Сегодня')
    expect(relativeDay(new Date(2026, 9, 22, 23, 55).toISOString(), now)).toBe('Сегодня')
    expect(relativeDay(new Date(2026, 9, 21, 23, 59).toISOString(), now)).toBe('Вчера')
    expect(relativeDay(new Date(2026, 9, 19, 12).toISOString(), now)).toBe('19 окт')
    expect(relativeDay(new Date(2026, 4, 1, 12).toISOString(), now)).toBe('1 мая')
    expect(relativeDay(new Date(2025, 11, 31, 12).toISOString(), now)).toBe('31 дек 2025')
    expect(relativeDay('мусор', now)).toBe('')
  })

  it('relativeDay: «вчера» через границу месяца', () => {
    expect(relativeDay(new Date(2026, 9, 31, 20).toISOString(), new Date(2026, 10, 1, 9))).toBe('Вчера')
  })

  it('memberSince', () => {
    expect(memberSince(new Date(2026, 2, 10).toISOString(), 312)).toBe('с нами с марта 2026 · 312 тренировок')
    expect(memberSince(null, 0)).toBe('0 тренировок')
    expect(memberSince('bad', 1)).toBe('1 тренировка')
  })

  it('dayTitle', () => {
    expect(dayTitle('2026-10-19')).toBe('пн, 19 окт')
  })
})

describe('строка «Вы» в рейтинге', () => {
  const e = (rank: number, username: string): LeaderboardEntry => ({
    rank,
    username,
    wpm: 80,
    accuracy: 97,
    mode: 'time',
    language: 'ru',
    durationSec: 30,
    createdAt: '2026-10-22T10:00:00Z',
  })
  const entries = [e(1, 'pechatnik'), e(2, 'Ivan'), e(3, 'kotolap')]

  it('в таблице — подсветка, без отдельной строки', () => {
    const me = e(2, 'ivan')
    expect(isMe(entries[1], me)).toBe(true)
    expect(isMe(entries[0], me)).toBe(false)
    expect(meOutside(entries, me)).toBe(false)
  })
  it('за пределами таблицы — отдельная строка', () => {
    expect(meOutside(entries, e(57, 'ivan'))).toBe(true)
  })
  it('гость — ничего', () => {
    expect(meOutside(entries, null)).toBe(false)
    expect(isMe(entries[0], null)).toBe(false)
  })
})

describe('маршруты', () => {
  it('хэш ↔ страница', () => {
    expect(pageFromHash('#/leaderboard')).toBe('leaderboard')
    expect(pageFromHash('#/cabinet')).toBe('cabinet')
    expect(pageFromHash('#/theme')).toBe('theme')
    expect(pageFromHash('')).toBe('train')
    expect(pageFromHash('#/unknown')).toBe('train')
    expect(hashFor('cabinet')).toBe('#/cabinet')
    expect(hashFor('train')).toBe('#/')
  })
})

describe('API: рейтинг и статистика', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', new MemStorage())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('getLeaderboard: параметры запроса; гость — без Authorization', async () => {
    const body = { entries: [], me: null }
    const fetchMock = vi.fn(async () => jsonResponse(200, body))
    vi.stubGlobal('fetch', fetchMock)
    const r = await api.getLeaderboard('week', 'speed')
    expect(r).toEqual(body)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/leaderboard?period=week&metric=speed&take=50')
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined()
  })

  it('getLeaderboard: с токеном — Bearer', async () => {
    setToken('tok')
    const fetchMock = vi.fn(async () => jsonResponse(200, { entries: [], me: null }))
    vi.stubGlobal('fetch', fetchMock)
    await api.getLeaderboard('day', 'accuracy', 10)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/leaderboard?period=day&metric=accuracy&take=10')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok')
  })

  it('getLeaderboard: сигнал отмены передаётся в fetch', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { entries: [], me: null }))
    vi.stubGlobal('fetch', fetchMock)
    const ctrl = new AbortController()
    await api.getLeaderboard('all', 'speed', 50, ctrl.signal)
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.signal).toBe(ctrl.signal)
  })

  it('getStats: tzOffset в запросе', async () => {
    setToken('tok')
    const stats = { total: 0, bestWpm: 0, avgWpm: 0, avgAccuracy: 0, practiceSeconds: 0, firstResultAt: null, daily: [] }
    const fetchMock = vi.fn(async () => jsonResponse(200, stats))
    vi.stubGlobal('fetch', fetchMock)
    expect(await api.getStats(-180)).toEqual(stats)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/results/me/stats?tzOffset=-180')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok')
  })

  it('getStats: по умолчанию — смещение текущего пояса', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, {}))
    vi.stubGlobal('fetch', fetchMock)
    await api.getStats()
    const [url] = fetchMock.mock.calls[0] as unknown as [string]
    expect(url).toBe(`/api/results/me/stats?tzOffset=${new Date().getTimezoneOffset()}`)
  })

  it('getResults: take ограничен 1..100', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, []))
    vi.stubGlobal('fetch', fetchMock)
    await api.getResults(10)
    await api.getResults(500)
    await api.getResults(0)
    const urls = fetchMock.mock.calls.map((c) => (c as unknown as [string])[0])
    expect(urls).toEqual(['/api/results/me?take=10', '/api/results/me?take=100', '/api/results/me?take=1'])
  })

  it('ошибка сервера → ApiError с русским сообщением', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(500, { message: 'boom' })))
    const err = await api.getLeaderboard('week', 'speed').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).message).toMatch(/Сервер временно недоступен/)
  })
})
