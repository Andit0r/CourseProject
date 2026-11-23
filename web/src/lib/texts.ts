// Локальные заглушки текстов (до появления API). Только символы, которые есть на клавиатуре.

import { getWords } from './wordBank.svelte'

export type Lang = 'ru' | 'en'

const RU: string[] = [
  'Хороший почерк рождается из терпения, а скорость печати из привычки не смотреть на клавиши.',
  'Каждое утро он выходил к реке и считал лодки, пока туман не уходил за дальний лес.',
  'Ровный темп важнее рывков, потому что пальцы запоминают движение, а не спешку.',
  'Старый мастер говорил, что инструмент любит тех, кто возвращает его на место.',
  'В маленьком городе все знали, когда открывается булочная и кто приходит первым.',
  'Если ошибся, не торопись исправлять, сначала пойми, какой палец сбился с пути.',
  'Осенью парк становится тише, и шаги по листьям слышны за целый квартал.',
  'Хорошая книга начинается с вопроса, на который автор сам долго искал ответ.',
  'Поезд шёл медленно, и за окном успевали меняться поля, мосты и деревни.',
  'Чтобы выучить новую раскладку, достаточно двадцати минут в день и немного упрямства.',
  'Тишина в библиотеке бывает такой плотной, что слышно, как переворачивают страницы.',
  'Сначала точность, потом скорость, и только затем красота движения.',
  'Дождь стучал по крыше всю ночь, а к утру небо стало чистым и высоким.',
  'Она записывала идеи на полях тетради, чтобы вечером собрать их в один план.',
  'Короткие перерывы помогают рукам отдохнуть и сохранить свежую голову.',
  'На кухне пахло корицей, и чайник уже второй раз собирался закипеть.',
]

const EN: string[] = [
  'Good handwriting grows from patience, and typing speed grows from the habit of not looking at the keys.',
  'Every morning he walked to the river and counted the boats until the fog lifted.',
  'A steady pace beats short bursts, because fingers remember motion, not hurry.',
  'The old craftsman said that tools love the people who put them back in place.',
  'In a small town everyone knew when the bakery opened and who came in first.',
  'When you make a mistake, do not rush to fix it, first notice which finger slipped.',
  'In autumn the park grows quiet, and footsteps on the leaves carry for a block.',
  'A good book starts with a question the author spent years trying to answer.',
  'The train moved slowly, and fields, bridges and villages drifted past the window.',
  'To learn a new layout, twenty minutes a day and a little stubbornness are enough.',
  'Accuracy first, then speed, and only after that the beauty of the motion.',
  'Rain tapped on the roof all night, and by morning the sky was clear and high.',
  'She wrote ideas in the margins of her notebook and turned them into a plan at night.',
  'Short breaks help your hands rest and keep your head fresh.',
  'The kitchen smelled of cinnamon, and the kettle was about to boil again.',
  'Small daily practice adds up faster than one long session once a week.',
]

export const SENTENCES: Record<Lang, string[]> = { ru: RU, en: EN }

/** Перемешивание Фишера–Йетса с подключаемым генератором (для тестов). */
export function shuffle<T>(items: T[], rnd: () => number = Math.random): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Набрать не меньше `minWords` слов из случайных предложений. */
export function makeText(lang: Lang, minWords: number, rnd: () => number = Math.random): string {
  const words: string[] = []
  while (words.length < minWords) {
    for (const s of shuffle(SENTENCES[lang], rnd)) {
      words.push(...s.split(' '))
      if (words.length >= minWords) break
    }
  }
  return words.join(' ')
}

/**
 * Ровно `count` случайных слов из словаря языка (`list`, по умолчанию текущий из wordBank) (режимы «Время» и «Слова»).
 * Одно и то же слово не идёт два раза подряд: при выборе следующего индекс
 * сдвигается, исключая предыдущий. Повторы допускаются, если список короче count.
 */
export function makeWords(
  lang: Lang,
  count: number,
  rnd: () => number = Math.random,
  list: readonly string[] = getWords(lang),
): string {
  const out: string[] = []
  let prev = -1
  for (let i = 0; i < count; i++) {
    const span = prev >= 0 ? list.length - 1 : list.length
    let idx = Math.min(Math.floor(rnd() * span), span - 1)
    if (prev >= 0 && idx >= prev) idx++
    out.push(list[idx])
    prev = idx
  }
  return out.join(' ')
}
