// Маршруты по хэшу: #/ — тренировка, #/theme, #/leaderboard, #/cabinet, #/admin[/вкладка].
import { isAdminHash } from './admin'

export type Page = 'train' | 'theme' | 'leaderboard' | 'cabinet' | 'admin'

const HASH: Record<Page, string> = {
  train: '#/',
  theme: '#/theme',
  leaderboard: '#/leaderboard',
  cabinet: '#/cabinet',
  admin: '#/admin',
}

export function hashFor(p: Page): string {
  return HASH[p]
}

export function pageFromHash(hash: string): Page {
  // У админки в хэше ещё и вкладка: #/admin/users (см. adminTabFromHash).
  if (isAdminHash(hash)) return 'admin'
  const found = (Object.keys(HASH) as Page[]).find((p) => p !== 'train' && HASH[p] === hash)
  return found ?? 'train'
}
