import { useCallback, useEffect, useMemo, useState } from 'react'
import { setPasswordChangeRequiredHandler, setUnauthorizedHandler } from '../../../services/apiClient'
import { authApi } from '../api/authApi'
import { privacyApi } from '../../privacy/api/privacyApi'
import { AuthContext } from './AuthContext'

/** Resolves to { user } or { error }; never rejects. */
const checkSession = () =>
  authApi.getCurrentUser().then(
    (user) => ({ user }),
    (error) => ({ error }),
  )

/**
 * Holds who is logged in. The session itself lives in an HTTP-only cookie the
 * browser manages; this provider only keeps the safe user details returned by
 * the API.
 *
 * status: 'loading' (checking the session) | 'authenticated' | 'unauthenticated'
 *         | 'error' (the server couldn't be reached, so we don't know yet)
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')

  const clearSession = useCallback(() => {
    setUser(null)
    setStatus('unauthenticated')
  }, [])

  // Only a 401 means "not logged in". A network or server error must not sign
  // the user out, because their cookie may still be valid, so it becomes the
  // 'error' state with a retry option instead.
  const applySessionCheck = useCallback(
    ({ user: currentUser, error }) => {
      if (currentUser) {
        setUser(currentUser)
        setStatus('authenticated')
      } else if (error?.status === 401) {
        clearSession()
      } else {
        setUser(null)
        setStatus('error')
      }
    },
    [clearSession],
  )

  // Restore the session after a page refresh.
  useEffect(() => {
    let cancelled = false
    checkSession().then((result) => {
      if (!cancelled) applySessionCheck(result)
    })
    return () => {
      cancelled = true
    }
  }, [applySessionCheck])

  const retrySession = useCallback(() => {
    setStatus('loading')
    checkSession().then(applySessionCheck)
  }, [applySessionCheck])

  // Any API call answered with 401 means the session has ended.
  useEffect(() => setUnauthorizedHandler(clearSession), [clearSession])

  // The API refuses everything until an admin-set password is replaced;
  // ProtectedRoute then shows the change-password screen.
  useEffect(
    () =>
      setPasswordChangeRequiredHandler(() =>
        setUser((current) => (current ? { ...current, mustChangePassword: true } : current)),
      ),
    [],
  )

  // Other sessions end; the API gives this browser a fresh cookie.
  const changePassword = useCallback(async (payload) => {
    const updated = await authApi.changePassword(payload)
    setUser((current) => ({ ...current, ...updated }))
    return updated
  }, [])

  const revokeOtherSessions = useCallback(() => authApi.revokeOtherSessions(), [])

  const acceptPrivacyNotice = useCallback(async (version) => {
    const updated = await privacyApi.acceptNotice(version)
    setUser((current) => ({ ...current, ...updated }))
    return updated
  }, [])

  const login = useCallback(async (credentials) => {
    const loggedInUser = await authApi.login(credentials)
    setUser(loggedInUser)
    setStatus('authenticated')
    return loggedInUser
  }, [])

  const register = useCallback((data) => authApi.register(data), [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated',
      login,
      register,
      logout,
      retrySession,
      changePassword,
      revokeOtherSessions,
      acceptPrivacyNotice,
    }),
    [user, status, login, register, logout, retrySession, changePassword, revokeOtherSessions, acceptPrivacyNotice],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
