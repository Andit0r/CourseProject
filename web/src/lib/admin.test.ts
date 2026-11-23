import { describe, expect, it } from 'vitest'
import { ApiError } from './api'
import {
  adminErrorText,
  adminTabFromHash,
  adminTabHash,
  authFailure,
  bulkLineCount,
  bulkResultText,
  buildQuery,
  formatDay,
  formatWhen,
  hasErrors,
  isAdminHash,
  itemsCount,
  kindOfCategory,
  languageFits,
  languagesFor,
  normalizeContent,
  pageCount,
  pageLabel,
  parseBulk,
  previewText,
  roleLabel,
  sameUser,
  textCategoryLabel,
  textStatusLabel,
  validateCategory,
  validateText,
} from './admin'
import { hashFor, pageFromHash } from './route'

describe('вкладки и хэш', () => {
  it('распознаёт хэш админки', () => {
    expect(isAdminHash('#/admin')).toBe(true)
    expect(isAdminHash('#/admin/users')).toBe(true)
    expect(isAdminHash('#/administrator')).toBe(false)
    expect(isAdminHash('#/')).toBe(false)
    expect(isAdminHash('')).toBe(false)
  })
  it('вкладка из хэша, по умолчанию — «Проверка»', () => {
    expect(adminTabFromHash('#/admin')).toBe('review')
    expect(adminTabFromHash('#/admin/')).toBe('review')
    expect(adminTabFromHash('#/admin/users')).toBe('users')
    expect(adminTabFromHash('#/admin/texts')).toBe('texts')
    expect(adminTabFromHash('#/admin/categories')).toBe('categories')
    expect(adminTabFromHash('#/admin/review')).toBe('review')
    expect(adminTabFromHash('#/admin/users/42')).toBe('users')
    expect(adminTabFromHash('#/admin/nope')).toBe('review')
    expect(adminTabFromHash('#/leaderboard')).toBe('review')
  })
  it('хэш вкладки обратим', () => {
    for (const t of ['review', 'users', 'texts', 'categories'] as const) {
      expect(adminTabHash(t)).toBe(`#/admin/${t}`)
      expect(adminTabFromHash(adminTabHash(t))).toBe(t)
    }
  })
  it('route.ts: #/admin и вкладки — страница admin, прочее не сломано', () => {
    expect(pageFromHash('#/admin')).toBe('admin')
    expect(pageFromHash('#/admin/texts')).toBe('admin')
    expect(pageFromHash('#/leaderboard')).toBe('leaderboard')
    expect(pageFromHash('#/cabinet')).toBe('cabinet')
    expect(pageFromHash('#/theme')).toBe('theme')
    expect(pageFromHash('#/whatever')).toBe('train')
    expect(pageFromHash('')).toBe('train')
    expect(hashFor('admin')).toBe('#/admin')
  })
})

describe('buildQuery', () => {
  it('пропускает пустые значения и кодирует', () => {
    expect(buildQuery({})).toBe('')
    expect(buildQuery({ q: '', page: 1 })).toBe('?page=1')
    expect(buildQuery({ q: '  ', a: null, b: undefined })).toBe('')
    expect(buildQuery({ q: 'иван & co', page: 2, pageSize: 20 })).toBe('?q=%D0%B8%D0%B2%D0%B0%D0%BD%20%26%20co&page=2&pageSize=20')
    expect(buildQuery({ q: ' a ' })).toBe('?q=a')
    expect(buildQuery({ n: 0, f: false })).toBe('?n=0&f=false')
    expect(buildQuery({ n: Number.NaN })).toBe('')
  })
})

describe('ошибки', () => {
  it('401 — выход, 403 — нет прав, остальное — нет', () => {
    expect(authFailure(new ApiError(401, 'x'))).toBe('logout')
    expect(authFailure(new ApiError(403, 'x'))).toBe('forbidden')
    expect(authFailure(new ApiError(400, 'x'))).toBeNull()
    expect(authFailure(new Error('x'))).toBeNull()
    expect(authFailure(null)).toBeNull()
  })
  it('текст ошибки: сообщение сервера как есть, догадки про логин на 409 заменяются', () => {
    expect(adminErrorText(new ApiError(400, 'Нельзя заблокировать себя.'))).toBe('Нельзя заблокировать себя.')
    expect(adminErrorText(new ApiError(409, 'В категории есть тексты.'), 'другое')).toBe('В категории есть тексты.')
    expect(adminErrorText(new ApiError(409, 'Этот логин уже занят.'), 'В категории есть тексты')).toBe('В категории есть тексты')
    expect(adminErrorText(new Error('boom'))).toBe('boom')
    expect(adminErrorText('строка')).toBe('Что-то пошло не так.')
  })
})

describe('пагинация', () => {
  it('число страниц и подпись', () => {
    expect(pageCount(0, 20)).toBe(1)
    expect(pageCount(20, 20)).toBe(1)
    expect(pageCount(21, 20)).toBe(2)
    expect(pageCount(Number.NaN, 20)).toBe(1)
    expect(pageLabel(2, 45, 20)).toBe('стр. 2 из 3')
    expect(pageLabel(9, 45, 20)).toBe('стр. 3 из 3')
    expect(pageLabel(1, 0, 20)).toBe('стр. 1 из 1')
  })
})

describe('подписи', () => {
  it('статус текста и роль', () => {
    expect(textStatusLabel(true)).toBe('Опубликован')
    expect(textStatusLabel(false)).toBe('Черновик')
    expect(roleLabel('Admin')).toBe('Админ')
    expect(roleLabel('User')).toBe('Пользователь')
  })
  it('свой ник — без учёта регистра', () => {
    expect(sameUser('Ivan', 'ivan')).toBe(true)
    expect(sameUser('ivan', 'ivan2')).toBe(false)
    expect(sameUser('ivan', null)).toBe(false)
  })
  it('склонения', () => {
    expect(itemsCount(1)).toBe('1 элемент')
    expect(itemsCount(3)).toBe('3 элемента')
    expect(itemsCount(11)).toBe('11 элементов')
    expect(bulkResultText(5, 2)).toBe('Добавлено 5, пропущено 2')
  })
  it('языки по виду', () => {
    expect(languagesFor('code')).toEqual(['cs', 'js', 'sql', 'py'])
    expect(languagesFor('words')).toEqual(['ru', 'en'])
    expect(languagesFor('')).toHaveLength(6)
    expect(languageFits('quotes', 'en')).toBe(true)
    expect(languageFits('quotes', 'py')).toBe(false)
  })
  it('категория текста', () => {
    expect(textCategoryLabel({ categoryName: 'Классика', language: 'ru' })).toBe('Классика · русский')
    expect(textCategoryLabel({ categoryName: 'Контроллеры', language: 'cs' })).toBe('Контроллеры · C#')
    const cats = [
      { id: 1, kind: 'words' as const },
      { id: '2', kind: 'code' as const },
    ]
    expect(kindOfCategory(cats, '1')).toBe('words')
    expect(kindOfCategory(cats, 2)).toBe('code')
    expect(kindOfCategory(cats, '')).toBeNull()
    expect(kindOfCategory(cats, '9')).toBeNull()
  })
})

describe('даты', () => {
  const now = new Date(2026, 9, 22, 18, 0)
  it('день регистрации', () => {
    expect(formatDay(new Date(2025, 9, 19, 12).toISOString())).toBe('19 окт 2025')
    expect(formatDay('мусор')).toBe('—')
    expect(formatDay(null)).toBe('—')
  })
  it('сегодня / вчера / дата со временем', () => {
    expect(formatWhen(new Date(2026, 9, 22, 14, 5).toISOString(), now)).toBe('Сегодня, 14:05')
    expect(formatWhen(new Date(2026, 9, 21, 9, 7).toISOString(), now)).toBe('Вчера, 09:07')
    expect(formatWhen(new Date(2026, 8, 3, 10, 0).toISOString(), now)).toBe('3 сен, 10:00')
    expect(formatWhen(new Date(2025, 0, 1, 0, 0).toISOString(), now)).toBe('1 янв 2025, 00:00')
    expect(formatWhen('', now)).toBe('—')
  })
})

describe('тексты', () => {
  it('предпросмотр: одна строка, многоточие', () => {
    expect(previewText('коротко')).toBe('коротко')
    expect(previewText('if (x) {\n    return 1;\n}')).toBe('if (x) { return 1; }')
    const long = 'а'.repeat(100)
    const p = previewText(long, 70)
    expect(p.length).toBe(70)
    expect(p.endsWith('…')).toBe(true)
    expect(previewText('', 10)).toBe('')
  })
  it('нормализация', () => {
    expect(normalizeContent('quotes', '  Раз   два\nтри  ')).toBe('Раз два три')
    expect(normalizeContent('words', ' слово ')).toBe('слово')
    expect(normalizeContent('code', '\n\n  if (a) {\r\n    b();\r\n  }  \n\n')).toBe('  if (a) {\n    b();\n  }')
  })
  it('валидация слов', () => {
    expect(validateText('words', '')).toBe('Введите текст.')
    expect(validateText('words', '   ')).toBe('Введите текст.')
    expect(validateText('words', 'привет')).toBeNull()
    expect(validateText('words', 'два слова')).toMatch(/без пробелов/)
    expect(validateText('words', 'а'.repeat(30))).toBeNull()
    expect(validateText('words', 'а'.repeat(31))).toMatch(/длинно/)
  })
  it('валидация цитат: 20..600', () => {
    expect(validateText('quotes', 'а'.repeat(19))).toMatch(/коротко/)
    expect(validateText('quotes', 'а'.repeat(20))).toBeNull()
    expect(validateText('quotes', 'а'.repeat(600))).toBeNull()
    expect(validateText('quotes', 'а'.repeat(601))).toMatch(/длинно/)
  })
  it('валидация кода: 15..400, только ASCII', () => {
    expect(validateText('code', 'let x = 1;')).toMatch(/коротко/)
    expect(validateText('code', 'const total = 1;')).toBeNull()
    expect(validateText('code', 'const имя = 1; // ok')).toMatch(/ASCII/)
    expect(validateText('code', 'x'.repeat(401))).toMatch(/длинно/)
  })
})

describe('массовое добавление', () => {
  it('считает непустые строки', () => {
    expect(bulkLineCount('')).toBe(0)
    expect(bulkLineCount('a\n\n b \r\n\n')).toBe(2)
  })
  it('слова: годные, негодные и повторы', () => {
    const r = parseBulk('кот\n\nдва слова\nкот\n  пёс  \n', 'words')
    expect(r.items).toEqual([{ content: 'кот' }, { content: 'пёс' }])
    expect(r.invalid).toEqual([{ line: 3, error: 'Слово — без пробелов.' }])
    expect(r.duplicates).toBe(1)
  })
  it('цитаты: источник через « | »', () => {
    const q = 'Тише едешь — дальше будешь, говорят. | Пословица\nКороткая | Автор\nЕщё одна достаточно длинная цитата'
    const r = parseBulk(q, 'quotes')
    expect(r.items).toEqual([
      { content: 'Тише едешь — дальше будешь, говорят.', source: 'Пословица' },
      { content: 'Ещё одна достаточно длинная цитата' },
    ])
    expect(r.invalid.map((x) => x.line)).toEqual([2])
  })
  it('код: «|» не считается разделителем', () => {
    const r = parseBulk('const ok = a || b;', 'code')
    expect(r.items).toEqual([{ content: 'const ok = a || b;' }])
  })
})

describe('категории', () => {
  it('валидация формы', () => {
    expect(hasErrors(validateCategory({ name: 'Классика', kind: 'quotes', language: 'ru' }))).toBe(false)
    expect(validateCategory({ name: '', kind: 'quotes', language: 'ru' }).name).toBe('Введите название.')
    expect(validateCategory({ name: 'a', kind: 'quotes', language: 'ru' }).name).toMatch(/не короче/)
    expect(validateCategory({ name: 'a'.repeat(61), kind: 'quotes', language: 'ru' }).name).toMatch(/не длиннее/)
    expect(validateCategory({ name: 'Код', kind: '', language: 'ru' }).kind).toBe('Выберите вид.')
    expect(validateCategory({ name: 'Код', kind: 'code', language: 'ru' }).language).toMatch(/не подходит/)
    expect(validateCategory({ name: 'Код', kind: 'code', language: '' }).language).toBe('Выберите язык.')
  })
})
