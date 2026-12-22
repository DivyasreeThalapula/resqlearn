import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../features/auth/useAuth'
import { apiClient } from '../services/apiClient'
import { I18nContext } from './I18nContext'
import { DEFAULT_LANGUAGE, isSupportedLanguage, SUPPORTED_LANGUAGES } from './languages'
import { createTranslator } from './translate'

const STORAGE_KEY = 'resq.language'

const storedLanguage = () => {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return isSupportedLanguage(value) ? value : null
  } catch {
    return null
  }
}

/**
 * The interface language: the signed-in user's saved preference, or the
 * choice made on this device before signing in. Changing it saves it on the
 * account, so it follows the learner to other devices.
 */
export function I18nProvider({ children }) {
  const { user, updateUser } = useAuth()
  const [deviceLanguage, setDeviceLanguage] = useState(() => storedLanguage() ?? DEFAULT_LANGUAGE)
  const accountLanguage = user?.preferences?.language
  const language = isSupportedLanguage(accountLanguage) ? accountLanguage : deviceLanguage

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = SUPPORTED_LANGUAGES.find((l) => l.code === language)?.dir ?? 'ltr'
  }, [language])

  const setLanguage = useCallback(
    async (code) => {
      if (!isSupportedLanguage(code)) return
      setDeviceLanguage(code)
      try {
        window.localStorage.setItem(STORAGE_KEY, code)
      } catch {
        // Private browsing: the choice lasts for this visit only.
      }
      if (user) {
        const res = await apiClient.patch('/auth/preferences', { language: code })
        updateUser?.(res.data.user)
      }
    },
    [user, updateUser],
  )

  const value = useMemo(() => ({ language, setLanguage, t: createTranslator(language) }), [language, setLanguage])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
