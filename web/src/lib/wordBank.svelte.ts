// Словарь слов для режимов «Время/Слова/Работа над ошибками».
// По умолчанию — встроенный (мгновенно); серверный подменяет его в фоне, только для новых текстов.
import { loadContent } from './content'
import { WORDS } from './words'

type WordLang = 'ru' | 'en'

export const MIN_SERVER_WORDS = 50

let bank = $state.raw<Record<WordLang, string[]>>({ ru: WORDS.ru, en: WORDS.en })

/** Текущий словарь языка (встроенный или серверный). */
export function getWords(lang: WordLang): string[] {
  return bank[lang]
}

/** Слово годится: нижний регистр, без пробелов, 1..30 знаков. */
export function isValidWord(w: unknown): w is string {
  return typeof w === 'string' && w.length >= 1 && w.length <= 30 && w === w.toLowerCase() && !/\s/.test(w)
}

/** Серверные слова: невалидные отбрасываются, дубли убираются; меньше 50 — null. */
export function acceptServerWords(words: readonly unknown[]): string[] | null {
  const ok = [...new Set(words.filter(isValidWord))]
  return ok.length >= MIN_SERVER_WORDS ? ok : null
}

/** Загрузить словарь языка с сервера и подменить встроенный. Никогда не бросает. */
export async function refreshWords(lang: WordLang): Promise<void> {
  try {
    const items = await loadContent('words', lang)
    const words = acceptServerWords(items.map((i) => i.t))
    const cur = bank[lang]
    // тот же набор (запасной вариант = встроенный словарь) — ничего не меняем
    if (words && !(words.length === cur.length && words.every((w, i) => w === cur[i]))) bank = { ...bank, [lang]: words }
  } catch {
    /* остаётся текущий словарь */
  }
}

/** Вернуть встроенные словари (для тестов). */
export function resetWordBank(): void {
  bank = { ru: WORDS.ru, en: WORDS.en }
}
