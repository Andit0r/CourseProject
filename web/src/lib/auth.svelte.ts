// Состояние авторизации и окна входа. Токен хранится в localStorage (см. api.ts).
import { api, ApiError, getToken, setToken, type AuthResponse } from './api'
import type { AuthTab } from './authForm'

export interface User {
  username: string
  role: string
}

export const auth: { user: User | null; token: string | null } = $state({ user: null, token: null })

/** Окно входа/регистрации: открыто ли и на какой вкладке. */
export const authDialog: { open: boolean; tab: AuthTab } = $state({ open: false, tab: 'login' })

export function openAuth(tab: AuthTab = 'login'): void {
  authDialog.tab = tab
  authDialog.open = true
}

export function closeAuth(): void {
  authDialog.open = false
}

function apply(r: AuthResponse): void {
  setToken(r.token)
  auth.token = r.token
  auth.user = { username: r.username, role: r.role }
}

/** Бросает ApiError с русским сообщением. */
export async function login(username: string, password: string): Promise<void> {
  apply(await api.login(username, password))
}

export async function register(username: string, email: string, password: string): Promise<void> {
  apply(await api.register(username, email, password))
}

export function logout(): void {
  setToken(null)
  auth.token = null
  auth.user = null
}

/**
 * Восстановить сессию при старте: токен из хранилища → GET /api/me.
 * 401/403 — токен недействителен или пользователь заблокирован: разлогиниваем.
 * Сервер недоступен — токен оставляем (попробуем при следующем запуске), пока гость.
 */
export async function restore(): Promise<void> {
  const token = getToken()
  if (!token) return
  auth.token = token
  try {
    const me = await api.me()
    if (auth.token !== token) return // пока ждали, пользователь вошёл/вышел
    auth.user = { username: me.username, role: me.role }
  } catch (e) {
    if (auth.token !== token) return
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) logout()
  }
}
