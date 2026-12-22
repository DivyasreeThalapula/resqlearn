import { describe, expect, it } from 'vitest'
import { DEFAULT_LANGUAGE, isSupportedLanguage, SUPPORTED_LANGUAGES } from './languages'
import { createTranslator, dictionaries } from './translate'

const keysOf = (node, prefix = '') =>
  Object.entries(node).flatMap(([key, value]) =>
    value && typeof value === 'object' ? keysOf(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  )

describe('translations', () => {
  it('has a translation file for every supported language, with the same keys as English', () => {
    const english = keysOf(dictionaries[DEFAULT_LANGUAGE]).sort()
    for (const { code } of SUPPORTED_LANGUAGES) {
      expect(dictionaries[code], `locales/${code}.json`).toBeTruthy()
      expect(keysOf(dictionaries[code]).sort(), code).toEqual(english)
    }
  })

  it('fills in values and falls back to English, then to the key', () => {
    const t = createTranslator('en')
    expect(t('mfa.recoveryRemaining', { count: 3 })).toMatch(/^You have 3 recovery codes left/)
    expect(createTranslator('xx')('login.submit')).toBe('Log in')
    expect(t('no.such.key')).toBe('no.such.key')
  })

  it('only accepts languages that exist', () => {
    expect(isSupportedLanguage('en')).toBe(true)
    expect(isSupportedLanguage('fr')).toBe(false)
    expect(isSupportedLanguage(null)).toBe(false)
  })
})
