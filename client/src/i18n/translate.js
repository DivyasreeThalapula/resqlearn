import { DEFAULT_LANGUAGE } from './languages'

// Every locales/<code>.json file, bundled at build time.
const files = import.meta.glob('./locales/*.json', { eager: true, import: 'default' })
export const dictionaries = Object.fromEntries(
  Object.entries(files).map(([path, messages]) => [/([a-z-]+)\.json$/i.exec(path)[1], messages]),
)

const lookup = (messages, key) => key.split('.').reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), messages)

/**
 * t('mfa.recoveryRemaining', { count: 3 }) → the text in this language, with
 * {{count}} filled in. Missing in this language → English; missing in English
 * → the key itself (and a console warning in development).
 */
export const createTranslator = (language) => (key, values = {}) => {
  let text = lookup(dictionaries[language], key) ?? lookup(dictionaries[DEFAULT_LANGUAGE], key)
  if (typeof text !== 'string') {
    if (import.meta.env.DEV) console.warn(`Missing translation: ${key}`)
    return key
  }
  for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{{${name}}}`, String(value))
  return text
}
