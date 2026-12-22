import { useCallback, useEffect, useMemo, useState } from 'react'
import { setMfaSetupRequiredHandler, setPasswordChangeRequiredHandler, setUnauthorizedHandler } from '../../../services/apiClient'
import { authApi } from '../api/authApi'
import { privacyApi } from '../../privacy/api/privacyApi'
import { clearUserData } from '../../offline/offlineStore'
import { clearUserSnapshot, readUserSnapshot, saveUserSnapshot } from '../../offline/userSnapshot'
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
 *         | 'offline' (no connection, but this device was signed in: only the
 *           saved modules can be opened until the connection is back)
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')

  const clearSession = useCallback(() => {
    clearUserSnapshot()
    setUser(null)
    setStatus('unauthenticated')
  }, [])

  // Remember the signed-in user's basic details for starting up offline.
  useEffect(() => {
    if (status === 'authenticated' && user) saveUserSnapshot(user)
  }, [status, user])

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
      } else if (!error?.status && readUserSnapshot()) {
        // No connection at all (not a server error): open in offline mode.
        setUser(readUserSnapshot())
        setStatus('offline')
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

  // Started offline: check the session again as soon as the connection is back.
  useEffect(() => {
    if (status !== 'offline') return undefined
    const back = () => checkSession().then(applySessionCheck)
    window.addEventListener('online', back)
    return () => window.removeEventListener('online', back)
  }, [status, applySessionCheck])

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

  // Super admins must set up two-step verification before anything else.
  useEffect(
    () =>
      setMfaSetupRequiredHandler(() =>
        setUser((current) =>
          current ? { ...current, security: { ...current.security, mfaSetupRequired: true } } : current,
        ),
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

  // Resolves to { mfaRequired: true } when a two-step code is needed next.
  const login = useCallback(async (credentials) => {
    const result = await authApi.login(credentials)
    if (result.mfaRequired) return { mfaRequired: true }
    setUser(result.user)
    setStatus('authenticated')
    return { user: result.user }
  }, [])

  const verifyMfa = useCallback(async (payload) => {
    const result = await authApi.verifyMfa(payload)
    setUser(result.user)
    setStatus('authenticated')
    return result
  }, [])

  /** Merges fresh account details from the API (e.g. after saving preferences). */
  const updateUser = useCallback((updated) => {
    if (updated) setUser((current) => (current ? { ...current, ...updated } : current))
  }, [])

  const register = useCallback((data) => authApi.register(data), [])

  // Saved modules are removed from this device on logout. Changes not synced
  // yet stay (for this user only) and are sent at their next sign-in.
  const logout = useCallback(async () => {
    const userId = user?.id
    try {
      await authApi.logout()
    } finally {
      if (userId) await clearUserData(userId, { keepQueue: true }).catch(() => {})
      clearSession()
    }
  }, [clearSession, user])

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
      verifyMfa,
      updateUser,
    }),
    [
      user,
      status,
      login,
      register,
      logout,
      retrySession,
      changePassword,
      revokeOtherSessions,
      acceptPrivacyNotice,
      verifyMfa,
      updateUser,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
