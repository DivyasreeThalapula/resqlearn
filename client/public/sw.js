/*
 * ResQLearn service worker (issue #15).
 *
 * It keeps ONLY the app's own files (the page, scripts, styles, icons), so
 * the app opens without a connection. It never stores API responses: nothing
 * under /api is read from or written to its cache, and the API also answers
 * "Cache-Control: no-store". Saved modules and queued progress live in
 * IndexedDB, per signed-in user (src/features/offline/offlineStore.js).
 */
const CACHE = 'resqlearn-app-v1'
const SHELL = ['/index.html', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png']
const MAX_ASSETS = 150

/** The hashed scripts and styles the current index.html refers to. */
const assetsIn = (html) => [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1])

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await cache.addAll(SHELL)
      const html = await (await cache.match('/index.html')).text()
      await cache.addAll(assetsIn(html))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name)
      await self.clients.claim()
    })(),
  )
})

const trimAssets = async (cache) => {
  const keys = (await cache.keys()).filter((request) => new URL(request.url).pathname.startsWith('/assets/'))
  for (const request of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) await cache.delete(request)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  // Only this site's GET requests; never the API (private, always from the network).
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  // Pages: the network first (so new versions arrive), the saved app page when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request)
          if (response.ok) (await caches.open(CACHE)).put('/index.html', response.clone())
          return response
        } catch {
          return (await caches.match('/index.html')) ?? Response.error()
        }
      })(),
    )
    return
  }

  // Hashed build files never change: the cache first, then the network (and keep a copy).
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request)
        if (cached) return cached
        const response = await fetch(request)
        if (response.ok) {
          const cache = await caches.open(CACHE)
          await cache.put(request, response.clone())
          trimAssets(cache)
        }
        return response
      })(),
    )
    return
  }

  // Icons, manifest, favicon: the saved copy if there is one, refreshed in the background.
  if (SHELL.includes(url.pathname)) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request)
        const refresh = fetch(request)
          .then(async (response) => {
            if (response.ok) await (await caches.open(CACHE)).put(request, response.clone())
            return response
          })
          .catch(() => cached)
        return cached ?? refresh
      })(),
    )
  }
})
