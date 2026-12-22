/*
 * The last signed-in user's basic details (no tokens: the session itself is
 * an HTTP-only cookie the page can't read), so saved modules can be opened
 * when the app starts without a connection. Cleared on logout and whenever
 * the server says the session has ended.
 */
const KEY = 'resq.offlineUser'

export const saveUserSnapshot = (user) => {
  try {
    const { id, name, role, institution, preferences, privacy, security, mustChangePassword } = user
    window.localStorage.setItem(KEY, JSON.stringify({ id, name, role, institution, preferences, privacy, security, mustChangePassword }))
  } catch {
    // Storage unavailable: offline start-up just won't be possible.
  }
}

export const readUserSnapshot = () => {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

export const clearUserSnapshot = () => {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    // Nothing to clear.
  }
}
