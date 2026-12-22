/**
 * Reads the one-time token from an email link (#token=…) and removes it from
 * the address bar, so it doesn't stay in browser history or get shared by
 * copying the URL. The fragment is never sent to any server.
 */
export const takeTokenFromLocation = (location = window.location, history = window.history) => {
  const match = /(?:^#|&)token=([A-Za-z0-9_-]+)/.exec(location.hash ?? '')
  if (match && history?.replaceState) history.replaceState(null, '', `${location.pathname}${location.search}`)
  return match?.[1] ?? null
}
