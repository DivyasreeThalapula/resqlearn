/**
 * Registers the service worker (public/sw.js) in production builds. It keeps
 * the app's own files so the app opens without a connection; it never stores
 * API responses (see the comments in sw.js).
 */
export const registerServiceWorker = () => {
  if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Not supported or blocked: the app simply works online only.
    })
  })
}
