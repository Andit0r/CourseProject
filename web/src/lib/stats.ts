// Чистая логика страниц «Рейтинг» и «Кабинет»: даты, подписи, форматирование, шкала графика.
import type { DailyStat, LeaderboardEntry, ResultLanguage, ResultMode } from './api'
import { CODE_LANG_NAME } from './quotes'
import { pluralRu } from './metrics'

const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
const MONTHS_GEN = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
]
const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']

const pad2 = (n: number) => String(n).padStart(2, '0')

/** Локальная дата в виде yyyy-MM-dd. */
export function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/** Разбор yyyy-MM-dd как локальной полуночи. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export interface DaySlot extends DailyStat {
  /** День без тренировок (столбец пустой). */
  empty: boolean
}

/**
 * Ровно `days` последних локальных дней (от старого к свежему, последний — сегодня).
 * Дни без данных заполняются нулями; записи вне окна отбрасываются.
 */
export function fillDays(daily: readonly DailyStat[], today: Date = new Date(), days = 14): DaySlot[] {
  const byDate = new Map(daily.map((d) => [d.date, d]))
  const out: DaySlot[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
    const key = localDateKey(d)
    const hit = byDate.get(key)
    out.push(
      hit && hit.count > 0
        ? { date: key, avgWpm: hit.avgWpm, count: hit.count, empty: false }
        : { date: key, avgWpm: 0, count: 0, empty: true },
    )
  }
  return out
}

/** Индекс самого свежего дня с данными или -1. */
export function latestFilled(slots: readonly DaySlot[]): number {
  for (let i = slots.length - 1; i >= 0; i--) if (!slots[i].empty) return i
  return -1
}

/** Шкала оси Y: «круглый» максимум с запасом и три подписи (0, середина, максимум). */
export function chartScale(values: readonly number[]): { max: number; ticks: number[] } {
  const m = Math.max(10, ...values.filter((v) => Number.isFinite(v)))
  const step = m > 100 ? 25 : m > 40 ? 20 : 10
  const max = Math.ceil((m * 1.1) / step) * step
  return { max, ticks: [0, max / 2, max] }
}

/** «14 ч 20 м», «20 м», «0 м». */
export function formatPractice(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  return h > 0 ? `${h} ч ${m} м` : `${m} м`
}

const LANG_NAME: Record<'ru' | 'en', string> = { ru: 'русский', en: 'английский' }

function textLang(language: ResultLanguage): string {
  return language === 'en' ? LANG_NAME.en : LANG_NAME.ru
}

/** Подпись режима в истории тренировок: «Время 60 с · русский», «Код · C#». */
export function resultModeLabel(mode: ResultMode, language: ResultLanguage, durationSec: number): string {
  switch (mode) {
    case 'time':
      return `Время ${Math.round(durationSec)} с · ${textLang(language)}`
    case 'words':
      return `Слова · ${textLang(language)}`
    case 'quotes':
      return `Цитаты · ${textLang(language)}`
    case 'code': {
      const name = (CODE_LANG_NAME as Record<string, string>)[language]
      return name ? `Код · ${name}` : 'Код'
    }
    case 'errors':
      return `Работа над ошибками · ${textLang(language)}`
    case 'survival':
      return `Выживание · ${textLang(language)}`
    default:
      return String(mode)
  }
}

/** Короткая подпись режима в рейтинге: «Время 60», «Слова», «Цитаты». */
export function leaderboardModeLabel(mode: ResultMode, durationSec: number): string {
  switch (mode) {
    case 'time':
      return `Время ${Math.round(durationSec)}`
    case 'words':
      return 'Слова'
    case 'quotes':
      return 'Цитаты'
    case 'code':
      return 'Код'
    case 'errors':
      return 'Над ошибками'
    case 'survival':
      return 'Выживание'
    default:
      return String(mode)
  }
}

/** «Сегодня», «Вчера», «19 окт» (или «19 окт 2025» для другого года) — по локальному времени. */
export function relativeDay(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (day === today.getTime()) return 'Сегодня'
  if (day === yesterday.getTime()) return 'Вчера'
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`
}

/** Подпись дня графика: «пн, 19 окт». */
export function dayTitle(key: string): string {
  const d = parseDateKey(key)
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
}

/** «N тренировка/тренировки/тренировок». */
export function trainingsCount(n: number): string {
  return `${n} ${pluralRu(n, ['тренировка', 'тренировки', 'тренировок'])}`
}

/** «N забег/забега/забегов». */
export function runsCount(n: number): string {
  return `${n} ${pluralRu(n, ['забег', 'забега', 'забегов'])}`
}

/** Рекорд «Выживания»: «12 слов» или «—», если забегов не было. */
export function formatBestSurvival(n: number): string {
  const v = Math.floor(Number.isFinite(n) ? n : 0)
  return v > 0 ? `${v} ${pluralRu(v, ['слово', 'слова', 'слов'])}` : '—'
}

/** «с нами с марта 2026 · 312 тренировок»; без первой тренировки — только счётчик. */
export function memberSince(firstResultAt: string | null, total: number): string {
  const count = trainingsCount(total)
  if (!firstResultAt) return count
  const d = new Date(firstResultAt)
  if (Number.isNaN(d.getTime())) return count
  return `с нами с ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()} · ${count}`
}

/** Скорость целым числом. */
export function formatWpm(v: number): string {
  return String(Math.round(Number.isFinite(v) ? v : 0))
}

/** Проценты по-русски: «97,5%». */
export function formatPct(v: number, digits = 1): string {
  const n = Number.isFinite(v) ? v : 0
  return `${n.toLocaleString('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`
}

const sameName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0

/** Строка рейтинга — это запись текущего пользователя (`me`). */
export function isMe(entry: LeaderboardEntry, me: LeaderboardEntry | null): boolean {
  return !!me && entry.rank === me.rank && sameName(entry.username, me.username)
}

/** Показать отдельную строку «Ваше место»: `me` есть, но в видимой таблице его нет. */
export function meOutside(entries: readonly LeaderboardEntry[], me: LeaderboardEntry | null): boolean {
  return !!me && !entries.some((e) => isMe(e, me))
}
