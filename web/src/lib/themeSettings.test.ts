import { describe, expect, it } from 'vitest'
import { defaultSettings, mergeOnLogin, parseSettings, type AppearanceSettings } from './themeSettings'

const custom: AppearanceSettings = {
  v: 1,
  theme: 'night',
  custom: { bg: '#101010', text: '#eeeeee', accent: '#ffcc00', error: '#ff4444' },
  sound: { kind: 'mech', volume: 0.3 },
}

describe('parseSettings', () => {
  it('пусто и мусор → умолчания', () => {
    const d = defaultSettings()
    for (const raw of [null, undefined, '', 'not json', '{', '42', '[]', 'null', 7, [], true]) {
      expect(parseSettings(raw)).toEqual(d)
    }
  })

  it('читает корректные данные из JSON-строки и объекта', () => {
    expect(parseSettings(JSON.stringify(custom))).toEqual(custom)
    expect(parseSettings(custom)).toEqual(custom)
  })

  it('отбрасывает каждое плохое поле по отдельности', () => {
    const r = parseSettings({
      v: 99,
      theme: 'hacker',
      custom: { bg: '#123', text: 'red', accent: 5, error: '#ABCDEF' },
      sound: { kind: 'loud', volume: 'max' },
    })
    expect(r.v).toBe(1)
    expect(r.theme).toBe('paper')
    expect(r.custom.bg).toBe('#112233')
    expect(r.custom.text).toBe(defaultSettings().custom.text)
    expect(r.custom.accent).toBe(defaultSettings().custom.accent)
    expect(r.custom.error).toBe('#abcdef')
    expect(r.sound).toEqual(defaultSettings().sound)
  })

  it('громкость ограничивается 0…1, NaN/Infinity отбрасываются', () => {
    expect(parseSettings({ sound: { volume: 5 } }).sound.volume).toBe(1)
    expect(parseSettings({ sound: { volume: -1 } }).sound.volume).toBe(0)
    expect(parseSettings({ sound: { volume: Number.NaN } }).sound.volume).toBe(defaultSettings().sound.volume)
    expect(parseSettings('{"sound":{"volume":1e999}}').sound.volume).toBe(defaultSettings().sound.volume)
  })

  it('custom/sound не того типа не роняют разбор', () => {
    expect(parseSettings({ theme: 'ink', custom: 'x', sound: [1, 2] }).theme).toBe('ink')
  })

  it('недостающие поля берутся из fallback', () => {
    const r = parseSettings({ theme: 'dusk' }, custom)
    expect(r.theme).toBe('dusk')
    expect(r.custom).toEqual(custom.custom)
    expect(r.sound).toEqual(custom.sound)
  })

  it('не делит объекты с fallback', () => {
    const r = parseSettings(null, custom)
    r.custom.bg = '#000000'
    r.sound.volume = 0
    expect(custom.custom.bg).toBe('#101010')
    expect(custom.sound.volume).toBe(0.3)
  })
})

describe('mergeOnLogin', () => {
  it('на сервере пусто → локальные, отправить на сервер', () => {
    for (const server of [null, undefined, 'str', 5, []]) {
      const r = mergeOnLogin(server, custom)
      expect(r.push).toBe(true)
      expect(r.settings).toEqual(custom)
    }
  })

  it('на сервере есть настройки → серверные главнее', () => {
    const server = { v: 1, theme: 'glacier', sound: { kind: 'tick', volume: 0.9 } }
    const r = mergeOnLogin(server, custom)
    expect(r.push).toBe(false)
    expect(r.settings.theme).toBe('glacier')
    expect(r.settings.sound).toEqual({ kind: 'tick', volume: 0.9 })
    // кастомных цветов на сервере нет — остаются локальные
    expect(r.settings.custom).toEqual(custom.custom)
  })

  it('мусорные поля сервера заменяются локальными', () => {
    const r = mergeOnLogin({ theme: 'bad', custom: { bg: 'zzz' }, sound: { kind: 'soft', volume: 'x' } }, custom)
    expect(r.settings.theme).toBe('night')
    expect(r.settings.custom.bg).toBe('#101010')
    expect(r.settings.sound).toEqual({ kind: 'soft', volume: 0.3 })
  })
})
