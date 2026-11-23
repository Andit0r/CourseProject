// Клиентская валидация формы входа/регистрации. Правила совпадают с API:
// логин 3–24 символа, email до 254 символов, пароль от 8 символов (при регистрации).

export type AuthTab = 'login' | 'register'

export const USERNAME_MIN = 3
export const USERNAME_MAX = 24
export const EMAIL_MAX = 254
export const PASSWORD_MIN = 8

export interface AuthFields {
  username: string
  email: string
  password: string
  confirm: string
}

export type AuthErrors = Partial<Record<keyof AuthFields, string>>

/** Простая проверка формата: одна @, непустые части, в домене точка, без пробелов. */
export function isEmailLike(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
}

export function validateAuth(tab: AuthTab, f: AuthFields): AuthErrors {
  const e: AuthErrors = {}
  const name = f.username.trim()

  if (name === '') e.username = 'Введите логин.'
  else if (tab === 'register' && name.length < USERNAME_MIN) e.username = `Логин — не короче ${USERNAME_MIN} символов.`
  else if (tab === 'register' && name.length > USERNAME_MAX) e.username = `Логин — не длиннее ${USERNAME_MAX} символов.`

  if (tab === 'register') {
    const email = f.email.trim()
    if (email === '') e.email = 'Введите email.'
    else if (email.length > EMAIL_MAX) e.email = `Email — не длиннее ${EMAIL_MAX} символов.`
    else if (!isEmailLike(email)) e.email = 'Нужен адрес вида name@example.com.'
  }

  if (f.password === '') e.password = 'Введите пароль.'
  else if (tab === 'register' && f.password.length < PASSWORD_MIN) e.password = `Пароль — не короче ${PASSWORD_MIN} символов.`

  if (tab === 'register') {
    if (f.confirm === '') e.confirm = 'Повторите пароль.'
    else if (f.confirm !== f.password) e.confirm = 'Пароли не совпадают.'
  }
  return e
}

export function hasErrors(e: object): boolean {
  return Object.keys(e).length > 0
}

export interface PasswordFields {
  current: string
  next: string
  repeat: string
}

export type PasswordErrors = Partial<Record<keyof PasswordFields, string>>

/** Форма смены пароля: новый от 8 символов, совпадает с повтором и отличается от текущего. */
export function validatePasswordChange(f: PasswordFields): PasswordErrors {
  const e: PasswordErrors = {}
  if (f.current === '') e.current = 'Введите текущий пароль.'
  if (f.next === '') e.next = 'Введите новый пароль.'
  else if (f.next.length < PASSWORD_MIN) e.next = `Пароль — не короче ${PASSWORD_MIN} символов.`
  else if (f.next === f.current) e.next = 'Новый пароль должен отличаться от текущего.'
  if (f.repeat === '') e.repeat = 'Повторите новый пароль.'
  else if (f.repeat !== f.next) e.repeat = 'Пароли не совпадают.'
  return e
}

/** К какому полю относится конфликт 409 при регистрации (по тексту сообщения). */
export function conflictField(message: string): 'username' | 'email' | null {
  if (/почт|e-?mail/i.test(message)) return 'email'
  if (/логин|ник|username|user name|login/i.test(message)) return 'username'
  return null
}
