import { useCallback, useEffect, useState } from 'react'
import { useOffline } from '../features/offline/useOffline'
import { Link, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { learningApi } from '../features/learning/api/learningApi'
import { formatMinutes } from '../features/learning/constants'
import { LessonContent } from '../features/learning/components/LessonContent'
import { ProgressBar } from '../features/learning/components/ProgressBar'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const navLink =
  'inline-flex min-h-11 items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 ring-inset hover:bg-slate-50'

export function LessonPage() {
  const { recordCompletion } = useOffline()
  const { moduleId, lessonId } = useParams()
  const { user } = useAuth()
  const isLearner = user.role === ROLES.STUDENT || user.role === ROLES.TEACHER

  const loadModule = useCallback((signal) => learningApi.get(moduleId, signal), [moduleId])
  const loadLessons = useCallback((signal) => learningApi.lessons(moduleId, signal), [moduleId])
  const loadLesson = useCallback((signal) => learningApi.lesson(moduleId, lessonId, signal), [moduleId, lessonId])
  const loadProgress = useCallback(
    (signal) => (isLearner ? learningApi.progress(moduleId, signal) : Promise.resolve(null)),
    [moduleId, isLearner],
  )
  const { data: module } = useApiData(loadModule)
  const { data: lessons } = useApiData(loadLessons)
  const { data: lesson, error, isLoading } = useApiData(loadLesson)
  const { data: loadedProgress } = useApiData(loadProgress)
  const [savedProgress, setSavedProgress] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  useDocumentTitle(lesson?.title ?? 'Lesson')

  const progress = savedProgress?.module === moduleId ? savedProgress : loadedProgress

  // Remember where the learner is, so "Continue learning" brings them back here.
  useEffect(() => {
    if (isLearner && lesson?.id === lessonId) learningApi.setLastLesson(moduleId, lessonId).catch(() => {})
  }, [isLearner, lesson?.id, lessonId, moduleId])

  if (!lesson && isLoading) return <FullPageLoader label="Loading lesson…" />
  if (!lesson) {
    return (
      <div className="space-y-4">
        <Alert variant="error">{error?.message ?? 'This lesson is not available.'}</Alert>
        <Link to={`/learn/${moduleId}`} className="text-sm font-semibold text-brand-600">← Back to module</Link>
      </div>
    )
  }

  const index = lessons?.findIndex((l) => l.id === lessonId) ?? -1
  const previous = index > 0 ? lessons[index - 1] : null
  const next = index >= 0 && index < lessons.length - 1 ? lessons[index + 1] : null
  const isCompleted = progress?.completedLessons.includes(lessonId)

  const toggleCompleted = async () => {
    setIsSaving(true)
    setSaveError('')
    try {
      // Queued and synced later if the connection is lost (issue #15).
      const { progress: updated } = await recordCompletion({ moduleId, lessonId, completed: !isCompleted, progress })
      setSavedProgress(updated)
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
      <aside className="order-2 lg:order-1" aria-label="Lessons in this module">
        <Link to={`/learn/${moduleId}`} className="text-sm font-semibold text-brand-600 hover:text-brand-700">
          ← {module?.title ?? 'Module'}
        </Link>
        {isLearner && progress && (
          <div className="mt-4">
            <ProgressBar value={progress.completionPercentage} />
          </div>
        )}
        <ol className="mt-4 space-y-1">
          {(lessons ?? []).map((item, i) => {
            const done = progress?.completedLessons.includes(item.id)
            const current = item.id === lessonId
            return (
              <li key={item.id}>
                <Link
                  to={`/learn/${moduleId}/lessons/${item.id}`}
                  aria-current={current ? 'page' : undefined}
                  className={`flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm ${current ? 'bg-brand-50 font-semibold text-brand-800' : 'text-slate-700 hover:bg-slate-100'}`}
                >
                  <span className={done ? 'text-emerald-700' : 'text-slate-500'} aria-hidden="true">
                    {done ? '✓' : `${i + 1}.`}
                  </span>
                  {done && <span className="sr-only">Completed:</span>}
                  <span>{item.title}</span>
                </Link>
              </li>
            )
          })}
        </ol>
      </aside>

      <article className="order-1 min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 lg:order-2">
        <p className="text-sm text-slate-500">
          Lesson {index + 1 || '–'} of {lessons?.length ?? '–'} · {formatMinutes(lesson.estimatedDuration)}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{lesson.title}</h1>
        {lesson.description && <p className="mt-2 text-slate-600">{lesson.description}</p>}

        <div className="mt-6">
          <LessonContent lesson={lesson} />
        </div>

        {saveError && (
          <div className="mt-6">
            <Alert variant="error">{saveError}</Alert>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
          <div>{previous && <Link to={`/learn/${moduleId}/lessons/${previous.id}`} className={navLink}>← Previous</Link>}</div>
          <div className="flex flex-wrap gap-3">
            {isLearner && (
              <Button variant={isCompleted ? 'secondary' : 'primary'} onClick={toggleCompleted} isLoading={isSaving}>
                {isCompleted ? '✓ Completed (undo)' : 'Mark as completed'}
              </Button>
            )}
            {next ? (
              <Link to={`/learn/${moduleId}/lessons/${next.id}`} className={navLink}>
                Next lesson →
              </Link>
            ) : (
              <Link to={`/learn/${moduleId}`} className={navLink}>
                Finish
              </Link>
            )}
          </div>
        </div>
      </article>
    </div>
  )
}
