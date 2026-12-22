import { apiClient } from '../../services/apiClient'
import { enqueueChange, listQueuedChanges, removeQueuedChange, updateSavedProgress } from './offlineStore'

const BATCH_SIZE = 200 // the API accepts up to 200 changes per request

const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

/** Marks the change in a module's progress object, as the server will. */
export const applyToProgress = (progress, lessonId, completed) => {
  if (!progress) return progress
  const set = new Set(progress.completedLessons ?? [])
  if (completed) set.add(lessonId)
  else set.delete(lessonId)
  const completedLessons = [...set]
  const total = progress.totalLessons ?? 0
  return {
    ...progress,
    completedLessons,
    completedCount: completedLessons.length,
    completionPercentage: total ? Math.floor((completedLessons.length * 100) / total) : 0,
    lastAccessedLesson: lessonId,
  }
}

/**
 * Records a lesson completion made without a connection. It is sent later by
 * syncQueuedChanges; the time it happened decides conflicts on the server.
 */
export const queueLessonCompletion = async (userId, { moduleId, lessonId, completed }) => {
  const change = { id: newId(), moduleId, lessonId, action: completed ? 'complete' : 'uncomplete', occurredAt: new Date().toISOString() }
  await enqueueChange(userId, change)
  await updateSavedProgress(userId, moduleId, (progress) => applyToProgress(progress, lessonId, completed))
  return change
}

/**
 * Sends queued changes. Safe to call any number of times, from several tabs
 * or after a failed attempt: the server applies each change at most once.
 * Changes the server answered for (applied, duplicate, stale or rejected) are
 * removed; on a network failure everything stays queued for the next try.
 * Returns { sent, remaining, results, progress }.
 */
export const syncQueuedChanges = async (userId, client = apiClient) => {
  const queued = await listQueuedChanges(userId)
  const results = []
  const progress = []
  for (let i = 0; i < queued.length; i += BATCH_SIZE) {
    const batch = queued.slice(i, i + BATCH_SIZE).map(({ id, moduleId, lessonId, action, occurredAt }) => ({ id, moduleId, lessonId, action, occurredAt }))
    const res = await client.post('/progress/sync', { changes: batch })
    for (const result of res.data.results) {
      await removeQueuedChange(result.id)
      results.push(result)
    }
    progress.push(...(res.data.progress ?? []))
  }
  for (const moduleProgress of progress) await updateSavedProgress(userId, moduleProgress.module, () => moduleProgress)
  return { sent: queued.length, remaining: (await listQueuedChanges(userId)).length, results, progress }
}
