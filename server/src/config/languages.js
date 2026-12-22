/*
 * Languages for the interface and for content (issue #15). Only English is
 * available until pilot schools say which Indian languages they need
 * (decision D9). Adding one: add it here and in
 * client/src/i18n/languages.js, add a client/src/i18n/locales/<code>.json
 * translation file, and content can then be tagged with it. Codes are
 * ISO 639-1 (e.g. "hi" Hindi, "te" Telugu, "ta" Tamil).
 */
export const SUPPORTED_LANGUAGES = Object.freeze([
  Object.freeze({ code: "en", name: "English", nativeName: "English" }),
]);

export const LANGUAGE_CODES = Object.freeze(SUPPORTED_LANGUAGES.map((language) => language.code));
export const DEFAULT_LANGUAGE = "en";

/**
 * MongoDB condition for "content in this language". Content created before
 * languages existed has no `language` field and is English.
 */
export const languageFilter = (code) =>
  code === DEFAULT_LANGUAGE ? { $or: [{ language: code }, { language: { $exists: false } }, { language: null }] } : { language: code };
