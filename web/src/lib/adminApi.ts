// Клиент API панели администратора (все запросы — с Bearer-токеном). Ошибки — ApiError из api.ts.
import { request, type ResultLanguage, type ResultMode } from './api'
import { buildQuery } from './admin'

export type Id = number | string
export type TextKind = 'words' | 'quotes' | 'code'
export type TextLanguage = 'ru' | 'en' | 'cs' | 'js' | 'sql' | 'py'
export type UserRole = 'User' | 'Admin'
export type ModerationAction = 'exclude' | 'keep' | 'restore'

export interface AdminStats {
  users: number
  blockedUsers: number
  admins: number
  results: number
  resultsToday: number
  texts: number
  publishedTexts: number
  flaggedResults: number
}

export interface Paged<T> {
  items: T[]
  total: number
}

export interface AdminUser {
  id: Id
  username: string
  email: string
  role: string
  isBlocked: boolean
  createdAt: string
  resultsCount: number
  bestWpm: number | null
}

export interface AdminUserResult {
  id: Id
  mode: ResultMode
  language: ResultLanguage
  durationSec: number
  wpm: number
  accuracy: number
  errors: number
  consistency: number
  createdAt: string
  excludedFromLeaderboard: boolean
  reviewed: boolean
}

export interface SuspiciousResult {
  id: Id
  userId: Id
  username: string
  mode: ResultMode
  language: ResultLanguage
  durationSec: number
  wpm: number
  accuracy: number
  consistency: number
  createdAt: string
  excludedFromLeaderboard: boolean
  reason: string
}

export interface ModerationResponse {
  id: Id
  excludedFromLeaderboard: boolean
  reviewed: boolean
}

export interface AdminCategory {
  id: Id
  name: string
  kind: TextKind
  language: TextLanguage
  textCount: number
  publishedCount: number
}

export interface CategoryPayload {
  name: string
  kind: TextKind
  language: TextLanguage
}

export interface AdminText {
  id: Id
  categoryId: Id
  categoryName: string
  kind: TextKind
  language: TextLanguage
  content: string
  source: string | null
  isPublished: boolean
  length: number
  createdAt: string
}

export interface TextPayload {
  categoryId: Id
  content: string
  source?: string | null
  isPublished: boolean
}

export interface TextFilter {
  q?: string
  categoryId?: Id | ''
  kind?: TextKind | ''
  language?: TextLanguage | ''
  status?: 'published' | 'draft' | ''
  page?: number
  pageSize?: number
}

export interface UserFilter {
  q?: string
  page?: number
  pageSize?: number
}

export interface BulkPayload {
  categoryId: Id
  isPublished: boolean
  items: { content: string; source?: string }[]
}

const seg = (v: Id) => encodeURIComponent(String(v))
const clampTake = (n: number) => Math.min(100, Math.max(1, Math.round(n)))

/** Нормализация страницы со списком: сервер мог вернуть что-то неожиданное — не роняем таблицу. */
function paged<T>(r: Paged<T> | null | undefined): Paged<T> {
  return { items: Array.isArray(r?.items) ? r.items : [], total: Number.isFinite(r?.total) ? Number(r?.total) : 0 }
}
const list = <T>(r: T[] | null | undefined): T[] => (Array.isArray(r) ? r : [])

export const adminApi = {
  stats: (signal?: AbortSignal) => request<AdminStats>('/admin/stats', { auth: true, signal }),

  // ---- пользователи ----
  users: async (f: UserFilter = {}, signal?: AbortSignal) =>
    paged(
      await request<Paged<AdminUser>>(
        '/admin/users' + buildQuery({ q: f.q, page: f.page ?? 1, pageSize: f.pageSize ?? 20 }),
        { auth: true, signal },
      ),
    ),
  setBlocked: (id: Id, blocked: boolean) =>
    request<{ id: Id; isBlocked: boolean }>(`/admin/users/${seg(id)}/${blocked ? 'block' : 'unblock'}`, {
      method: 'POST',
      auth: true,
    }),
  setRole: (id: Id, role: UserRole) =>
    request<{ id: Id; role: string }>(`/admin/users/${seg(id)}/role`, { method: 'PUT', body: { role }, auth: true }),
  userResults: async (id: Id, take = 50, signal?: AbortSignal) =>
    list(await request<AdminUserResult[]>(`/admin/users/${seg(id)}/results${buildQuery({ take: clampTake(take) })}`, { auth: true, signal })),

  // ---- модерация ----
  suspicious: async (take = 50, signal?: AbortSignal) =>
    list(await request<SuspiciousResult[]>(`/admin/results/suspicious${buildQuery({ take: clampTake(take) })}`, { auth: true, signal })),
  moderate: (id: Id, action: ModerationAction) =>
    request<ModerationResponse>(`/admin/results/${seg(id)}/${action}`, { method: 'POST', auth: true }),

  // ---- категории ----
  categories: async (signal?: AbortSignal) => list(await request<AdminCategory[]>('/admin/categories', { auth: true, signal })),
  createCategory: (body: CategoryPayload) => request<{ id: Id }>('/admin/categories', { method: 'POST', body, auth: true }),
  updateCategory: (id: Id, body: CategoryPayload) =>
    request<unknown>(`/admin/categories/${seg(id)}`, { method: 'PUT', body, auth: true }),
  deleteCategory: (id: Id) => request<unknown>(`/admin/categories/${seg(id)}`, { method: 'DELETE', auth: true }),

  // ---- тексты ----
  texts: async (f: TextFilter = {}, signal?: AbortSignal) =>
    paged(
      await request<Paged<AdminText>>(
        '/admin/texts' +
          buildQuery({
            q: f.q,
            categoryId: f.categoryId,
            kind: f.kind,
            language: f.language,
            status: f.status,
            page: f.page ?? 1,
            pageSize: f.pageSize ?? 20,
          }),
        { auth: true, signal },
      ),
    ),
  createText: (body: TextPayload) => request<{ id: Id }>('/admin/texts', { method: 'POST', body, auth: true }),
  updateText: (id: Id, body: TextPayload) => request<unknown>(`/admin/texts/${seg(id)}`, { method: 'PUT', body, auth: true }),
  deleteText: (id: Id) => request<unknown>(`/admin/texts/${seg(id)}`, { method: 'DELETE', auth: true }),
  bulkTexts: (body: BulkPayload) =>
    request<{ created: number; skipped: number }>('/admin/texts/bulk', { method: 'POST', body, auth: true }),
}
