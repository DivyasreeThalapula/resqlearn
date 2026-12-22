import { createContext } from 'react'
import { DEFAULT_LANGUAGE } from './languages'
import { createTranslator } from './translate'

/**
 * Without a provider (e.g. a component rendered alone in a test) everything
 * is in English, so no screen ever shows raw keys.
 */
export const I18nContext = createContext({
  language: DEFAULT_LANGUAGE,
  setLanguage: async () => {},
  t: createTranslator(DEFAULT_LANGUAGE),
})
