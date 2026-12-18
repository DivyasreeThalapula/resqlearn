// After a new deployment, a tab opened on the old version may ask for page code
// that no longer exists on the server. Reloading fetches the new version.
const RELOAD_KEY = 'resqlearn:stale-build-reload'
const RELOAD_WINDOW_MS = 10_000

const STALE_BUILD_PATTERN =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i

/** True if this error means the page's code couldn't be loaded (usually after a deployment). */
export const isStaleBuildError = (error) =>
  Boolean(error) && (error.name === 'ChunkLoadError' || STALE_BUILD_PATTERN.test(String(error.message ?? error)))

/**
 * Reloads the page once. If the last automatic reload was moments ago, the
 * problem isn't an old version, so it returns false and lets the error screen
 * show instead of reloading forever.
 */
export const reloadOnceForNewVersion = () => {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
    if (Date.now() - last < RELOAD_WINDOW_MS) return false
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    // Storage can be unavailable (e.g. some private modes); reload anyway.
  }
  window.location.reload()
  return true
}
