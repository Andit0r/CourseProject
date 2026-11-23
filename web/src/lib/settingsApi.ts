// Синхронизация настроек внешнего вида с аккаунтом: GET/PUT /api/me/settings.
// Свой fetch, потому что request() из api.ts не поддерживает PUT.
import { API_BASE, ApiError, getToken } from './api'

async function call(method: 'GET' | 'PUT', body?: unknown, fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis)): Promise<unknown> {
  const token = getToken()
  if (!token) throw new ApiError(401, 'Нет токена')
  const headers: Record<string, string> = { Accept: 'application/json', Authorization: `Bearer ${token}` }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let res: Response
  try {
    res = await fetchImpl(API_BASE + '/me/settings', {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Нет связи с сервером')
  }
  if (!res.ok) throw new ApiError(res.status, `Код ${res.status}`)
  const text = await res.text().catch(() => '')
  try {
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}

const settingsOf = (data: unknown): unknown =>
  data && typeof data === 'object' && 'settings' in data ? (data as { settings: unknown }).settings : null

/** Настройки с сервера: объект или null (если их ещё нет). Бросает ApiError. */
export async function fetchSettings(fetchImpl?: typeof fetch): Promise<unknown> {
  return settingsOf(await call('GET', undefined, fetchImpl))
}

/** Сохранить настройки на сервере. Бросает ApiError. */
export async function saveSettings(settings: object, fetchImpl?: typeof fetch): Promise<void> {
  await call('PUT', { settings }, fetchImpl)
}
