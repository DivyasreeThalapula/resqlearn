import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { learningApi } from '../learning/api/learningApi'
import { OfflineContext } from './OfflineContext'
import { getSavedModule, listQueuedChanges, removeSavedModule, saveModuleBundle } from './offlineStore'
import { applyToProgress, queueLessonCompletion, syncQueuedChanges } from './syncQueue'

const RETRY_MS = 60_000

const isOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false)

/**
 * Connection state, saved modules and the sync queue for the signed-in user.
 * Queued lesson completions are sent when the connection comes back, every
 * minute while any are waiting, and when the person presses "Sync now".
 */
export function OfflineProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [online, setOnline] = useState(isOnline)
  const [pendingCount, setPendingCount] = useState(0)
  const [syncing, setSyncing] = useState(false)
  const [syncError, setSyncError] = useState(false)
  const inFlight = useRef(null)

  const refreshPending = useCallback(async () => {
    setPendingCount(userId ? (await listQueuedChanges(userId)).length : 0)
  }, [userId])

  const syncNow = useCallback(async () => {
    if (!userId || !isOnline()) return null
    // One sync at a time; a second call waits for the running one.
    if (inFlight.current) return inFlight.current
    setSyncing(true)
    inFlight.current = syncQueuedChanges(userId)
      .then((outcome) => {
        setSyncError(false)
        return outcome
      })
      .catch(() => {
        setSyncError(true)
        return null
      })
      .finally(async () => {
        inFlight.current = null
        setSyncing(false)
        await refreshPending()
      })
    return inFlight.current
  }, [userId, refreshPending])

  useEffect(() => {
    const up = () => {
      setOnline(true)
      syncNow()
    }
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [syncNow])

  // On sign-in (or reload): count what's waiting and try to send it.
  useEffect(() => {
    if (!userId) return undefined
    let cancelled = false
    listQueuedChanges(userId).then((queued) => {
      if (cancelled) return
      setPendingCount(queued.length)
      if (queued.length) syncNow()
    })
    return () => {
      cancelled = true
    }
  }, [userId, syncNow])

  useEffect(() => {
    if (!userId || !pendingCount || !online) return undefined
    const timer = setInterval(() => syncNow(), RETRY_MS)
    return () => clearInterval(timer)
  }, [userId, pendingCount, online, syncNow])

  /**
   * Marks a lesson (not) completed. Online: straight to the server. Offline,
   * or if the request can't reach the server: queued and synced later.
   * Resolves to { progress, queued }.
   */
  const recordCompletion = useCallback(
    async ({ moduleId, lessonId, completed, progress }) => {
      if (isOnline()) {
        try {
          return { progress: await learningApi.setLessonCompleted(moduleId, lessonId, completed), queued: false }
        } catch (error) {
          if (error.status) throw error // the server answered: a real error, not a lost connection
        }
      }
      await queueLessonCompletion(userId, { moduleId, lessonId, completed })
      await refreshPending()
      return { progress: applyToProgress(progress, lessonId, completed), queued: true }
    },
    [userId, refreshPending],
  )

  const saveModule = useCallback(async (moduleId) => saveModuleBundle(userId, await learningApi.offlineBundle(moduleId)), [userId])
  const removeModule = useCallback((moduleId) => removeSavedModule(userId, moduleId), [userId])
  const isModuleSaved = useCallback(async (moduleId) => Boolean(userId && (await getSavedModule(userId, moduleId))), [userId])

  // Nothing is pending for nobody: signed out shows 0 without storing it.
  const visiblePending = userId ? pendingCount : 0
  const value = useMemo(
    () => ({ online, pendingCount: visiblePending, syncing, syncError, syncNow, recordCompletion, saveModule, removeModule, isModuleSaved, refreshPending }),
    [online, visiblePending, syncing, syncError, syncNow, recordCompletion, saveModule, removeModule, isModuleSaved, refreshPending],
  )
  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>
}
