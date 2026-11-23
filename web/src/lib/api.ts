// Небольшой клиент API поверх fetch. Без зависимостей от Svelte: легко тестируется с моком fetch.
import type { KeyStat } from './metrics'
import type { WeakKey } from './weakWords'

export const API_BASE = '/api'
export const TOKEN_KEY = 'typemaster.token'

export type Role = string

export interface AuthResponse {
  token: string
  username: string
  role: Role
}

export interface MeResponse {
  username: string
  role: Role
}

export type ResultMode = 'time' | 'words' | 'quotes' | 'code' | 'errors' | 'survival'
/** Язык текста (ru/en) или язык программирования для режима «Код». */
export type ResultLanguage = 'ru' | 'en' | 'cs' | 'js' | 'sql' | 'py'

export interface ResultPayload {
  mode: ResultMode
  language: ResultLanguage
  durationSec: number
  wpm: number
  cpm: number
  accuracy: number
  errors: number
  consistency: number
  keyStats: KeyStat[]
  /** Только «Выживание»: слов спасено. */
  score?: number
}

/** Ошибка запроса к API. `status` = 0 — сервер недоступен (сеть, обрыв). */
export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

// ---- токен ----

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* хранилище недоступно (приватный режим и т.п.) — живём без запоминания */
  }
}

// ---- разбор ошибок ----

export type ErrorContext = 'login' | 'register' | 'session' | 'default'

const hasCyrillic = (s: string) => /[а-яё]/i.test(s)

/**
 * Понятное русское сообщение по коду ответа. Сообщение сервера берётся, если оно на русском
 * (для 400/409 сервер точнее знает, что не так); иначе — своё по коду.
 */
export function errorMessage(status: number, serverMessage?: string | null, context: ErrorContext = 'default'): string {
  const server = typeof serverMessage === 'string' ? serverMessage.trim() : ''
  const preferServer = server !== '' && hasCyrillic(server)

  switch (true) {
    case status === 0:
      return 'Нет связи с сервером. Проверьте подключение и попробуйте ещё раз.'
    case status === 400:
      return preferServer ? server : 'Проверьте введённые данные.'
    case status === 401:
      if (context === 'login') return 'Неверный логин или пароль.'
      return 'Сессия истекла — войдите снова.'
    case status === 403:
      return preferServer ? server : 'Аккаунт заблокирован.'
    case status === 409:
      if (preferServer) return server
      // Сервер различает конфликт логина и почты; если текст не на русском — угадываем по нему.
      return /e-?mail|почт/i.test(server) ? 'Эта почта уже используется.' : 'Этот логин уже занят.'
    case status === 429:
      return 'Слишком много попыток. Подождите немного и попробуйте снова.'
    case status >= 500:
      return 'Сервер временно недоступен. Попробуйте позже.'
    default:
      return preferServer ? server : `Что-то пошло не так (код ${status}).`
  }
}

// ---- запрос ----

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  /** Подставить Bearer-токен из хранилища. */
  auth?: boolean
  context?: ErrorContext
  fetchImpl?: typeof fetch
  /** Отмена запроса (устаревший ответ при быстром переключении фильтров). */
  signal?: AbortSignal
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = false, context = 'default' } = opts
  const doFetch = opts.fetchImpl ?? globalThis.fetch.bind(globalThis)

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) {
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  let res: Response
  try {
    res = await doFetch(API_BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: opts.signal,
    })
  } catch {
    throw new ApiError(0, errorMessage(0, null, context))
  }

  let data: unknown = null
  const text = await res.text().catch(() => '')
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!res.ok) {
    const msg = data && typeof data === 'object' && 'message' in data ? (data as { message: unknown }).message : null
    throw new ApiError(res.status, errorMessage(res.status, typeof msg === 'string' ? msg : null, context))
  }
  return data as T
}

// ---- рейтинг и статистика ----

export type LeaderboardPeriod = 'day' | 'week' | 'all'
export type LeaderboardMetric = 'speed' | 'accuracy'

export interface LeaderboardEntry {
  rank: number
  username: string
  /** Слова в минуту (знаки ÷ 5). */
  wpm: number
  /** Точность, 0..100. */
  accuracy: number
  mode: ResultMode
  language: ResultLanguage
  durationSec: number
  createdAt: string
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[]
  /** Лучшая запись текущего пользователя с реальным местом; null для гостя или без результатов. */
  me: LeaderboardEntry | null
}

export interface DailyStat {
  /** Локальная дата yyyy-MM-dd. */
  date: string
  avgWpm: number
  count: number
}

export interface StatsResponse {
  total: number
  bestWpm: number
  /** Средняя скорость за 30 дней. */
  avgWpm: number
  /** Средняя точность за 30 дней, 0..100. */
  avgAccuracy: number
  practiceSeconds: number
  firstResultAt: string | null
  /** Только дни с результатами за последние 14 локальных дней. */
  daily: DailyStat[]
  /** Рекорд «Выживания»: слов спасено; 0, если забегов не было. */
  bestSurvival: number
}

export interface ResultItem {
  id: number | string
  mode: ResultMode
  language: ResultLanguage
  durationSec: number
  wpm: number
  cpm: number
  accuracy: number
  errors: number
  consistency: number
  createdAt: string
}

const q = (v: string | number) => encodeURIComponent(String(v))

// ---- эндпоинты ----

export const api = {
  login: (username: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: { username, password }, context: 'login' }),
  register: (username: string, email: string, password: string) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: { username, email, password }, context: 'register' }),
  me: () => request<MeResponse>('/me', { auth: true, context: 'session' }),
  /** Смена пароля: 204 без тела; 400 — сообщение сервера как есть. */
  changePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
    await request<null>('/me/password', { method: 'PUT', body: { currentPassword, newPassword }, auth: true, context: 'session' })
  },
  saveResult: (payload: ResultPayload) =>
    request<{ id: number | string }>('/results', { method: 'POST', body: payload, auth: true, context: 'session' }),
  /** Слабые клавиши пользователя (только с ≥10 нажатиями), по убыванию доли промахов. */
  /** Без клавиш с нулём промахов: буква без ошибок не бывает «слабой» (клиентская защита). */
  getWeakKeys: async (take = 5): Promise<WeakKey[]> => {
    const keys = await request<WeakKey[]>(`/results/me/weak-keys?take=${encodeURIComponent(String(take))}`, {
      auth: true,
      context: 'session',
    })
    return (Array.isArray(keys) ? keys : []).filter((k) => k && Number(k.misses) > 0 && Number(k.missRate) > 0)
  },
  /** Публичный рейтинг; с токеном сервер заполняет `me`. */
  getLeaderboard: (period: LeaderboardPeriod, metric: LeaderboardMetric, take = 50, signal?: AbortSignal) =>
    request<LeaderboardResponse>(`/leaderboard?period=${q(period)}&metric=${q(metric)}&take=${q(take)}`, { auth: true, signal }),
  /** Сводная статистика пользователя; tzOffset — как Date.getTimezoneOffset() (минуты). */
  getStats: (tzOffset = new Date().getTimezoneOffset(), signal?: AbortSignal) =>
    request<StatsResponse>(`/results/me/stats?tzOffset=${q(tzOffset)}`, { auth: true, context: 'session', signal }),
  /** Последние результаты пользователя, take 1..100. */
  getResults: (take = 20, signal?: AbortSignal) =>
    request<ResultItem[]>(`/results/me?take=${q(Math.min(100, Math.max(1, Math.round(take))))}`, { auth: true, context: 'session', signal }),
}
