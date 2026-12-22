/*
 * What this device keeps for offline use (issue #15), always per signed-in
 * user, in the browser's IndexedDB (private to this browser profile; never an
 * HTTP or shared cache):
 *   - modules: saved module bundles (module, lessons' text, progress);
 *   - queue:   lesson completions made offline, waiting to be synced.
 * Tests use an in-memory backend (setOfflineBackend(createMemoryBackend())).
 */

const DB_NAME = 'resqlearn-offline'
const DB_VERSION = 1

const request = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

export const createIndexedDbBackend = (indexedDB = globalThis.indexedDB) => {
  let dbPromise = null
  const open = () => {
    if (!dbPromise) {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('modules')) {
          db.createObjectStore('modules', { keyPath: ['userId', 'moduleId'] }).createIndex('userId', 'userId')
        }
        if (!db.objectStoreNames.contains('queue')) {
          db.createObjectStore('queue', { keyPath: 'id' }).createIndex('userId', 'userId')
        }
      }
      dbPromise = request(req)
    }
    return dbPromise
  }
  const store = async (name, mode) => (await open()).transaction(name, mode).objectStore(name)

  return {
    async put(name, value) {
      await request((await store(name, 'readwrite')).put(value))
    },
    async get(name, key) {
      return (await request((await store(name, 'readonly')).get(key))) ?? null
    },
    async listByUser(name, userId) {
      return request((await store(name, 'readonly')).index('userId').getAll(userId))
    },
    async delete(name, key) {
      await request((await store(name, 'readwrite')).delete(key))
    },
  }
}

/** Same interface, in memory. */
export const createMemoryBackend = () => {
  const stores = { modules: new Map(), queue: new Map() }
  const keyOf = (name, value) => (name === 'modules' ? `${value.userId}|${value.moduleId}` : value.id)
  const keyFrom = (name, key) => (Array.isArray(key) ? key.join('|') : key)
  return {
    async put(name, value) {
      stores[name].set(keyOf(name, value), structuredClone(value))
    },
    async get(name, key) {
      const value = stores[name].get(keyFrom(name, key))
      return value ? structuredClone(value) : null
    },
    async listByUser(name, userId) {
      return [...stores[name].values()].filter((v) => v.userId === userId).map((v) => structuredClone(v))
    },
    async delete(name, key) {
      stores[name].delete(keyFrom(name, key))
    },
  }
}

let backend = null
const db = () => {
  if (!backend) backend = globalThis.indexedDB ? createIndexedDbBackend() : createMemoryBackend()
  return backend
}

/** For tests: use another backend. */
export const setOfflineBackend = (next) => {
  backend = next
}

export const isOfflineStorageAvailable = () => Boolean(globalThis.indexedDB)

// ----- Saved modules -----

export const saveModuleBundle = (userId, bundle) =>
  db().put('modules', { userId, moduleId: bundle.module.id, bundle, savedAt: bundle.savedAt ?? new Date().toISOString() })

export const getSavedModule = async (userId, moduleId) => (await db().get('modules', [userId, moduleId]))?.bundle ?? null

export const listSavedModules = async (userId) =>
  (await db().listByUser('modules', userId))
    .map((entry) => ({ ...entry.bundle.module, savedAt: entry.savedAt, lessonCount: entry.bundle.lessons.length }))
    .sort((a, b) => a.title.localeCompare(b.title))

export const removeSavedModule = (userId, moduleId) => db().delete('modules', [userId, moduleId])

/** Keeps the saved copy's progress in step with changes made on this device. */
export const updateSavedProgress = async (userId, moduleId, update) => {
  const entry = await db().get('modules', [userId, moduleId])
  if (!entry) return
  entry.bundle = { ...entry.bundle, progress: update(entry.bundle.progress) }
  await db().put('modules', entry)
}

// ----- Pending lesson completions -----

export const enqueueChange = (userId, change) => db().put('queue', { ...change, userId })
export const listQueuedChanges = async (userId) =>
  (await db().listByUser('queue', userId)).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
export const removeQueuedChange = (id) => db().delete('queue', id)

/** On logout: remove this user's saved modules; keep unsynced changes only if there are any. */
export const clearUserData = async (userId, { keepQueue = true } = {}) => {
  for (const entry of await db().listByUser('modules', userId)) await db().delete('modules', [userId, entry.moduleId])
  if (!keepQueue) for (const change of await db().listByUser('queue', userId)) await db().delete('queue', change.id)
}
