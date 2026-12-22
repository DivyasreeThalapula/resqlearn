/*
 * Interface languages. Only English for now: which Indian languages to add is
 * decided with pilot schools (decision D9). To add one:
 *   1. add it here (ISO 639-1 code, e.g. "hi", "te", "ta");
 *   2. add locales/<code>.json with the same keys as locales/en.json (a test
 *      checks they match; missing keys fall back to English);
 *   3. add the code to server/src/config/languages.js.
 * `dir` is "rtl" for right-to-left scripts (e.g. Urdu).
 */
export const SUPPORTED_LANGUAGES = [{ code: 'en', name: 'English', nativeName: 'English', dir: 'ltr' }]

export const DEFAULT_LANGUAGE = 'en'

export const isSupportedLanguage = (code) => SUPPORTED_LANGUAGES.some((language) => language.code === code)

export const languageName = (code) => SUPPORTED_LANGUAGES.find((language) => language.code === code)?.nativeName ?? code
