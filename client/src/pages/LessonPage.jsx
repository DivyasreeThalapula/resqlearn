import { useCallback, useEffect, useState } from 'react'
import { useOffline } from '../features/offline/useOffline'
import { Link, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button, ButtonLink } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { learningApi } from '../features/learning/api/learningApi'
import { formatMinutes } from '../features/learning/constants'
import { LessonContent } from '../features/learning/components/LessonContent'
import { ProgressBar } from '../features/learning/components/ProgressBar'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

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
        <ButtonLink to={`/learn/${moduleId}`} variant="secondary" icon="arrowLeft">Back to module</ButtonLink>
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
    <div className="grid gap-6 lg:grid-cols-[17rem_1fr] lg:gap-8">
      <aside className="order-2 lg:order-1 lg:sticky lg:top-20 lg:self-start" aria-label="Lessons in this module">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <Link
            to={`/learn/${moduleId}`}
            className="flex min-h-10 items-center gap-1.5 rounded-xl px-2 text-sm font-extrabold text-slate-800 hover:text-brand-700"
          >
            <Icon name="arrowLeft" className="size-4" />
            <span className="truncate">{module?.title ?? 'Module'}</span>
          </Link>
          {isLearner && progress && (
            <div className="mt-2 px-2">
              <ProgressBar value={progress.completionPercentage} size="sm" />
            </div>
          )}
          <ol className="mt-3 space-y-0.5">
            {(lessons ?? []).map((item, i) => {
              const done = progress?.completedLessons.includes(item.id)
              const current = item.id === lessonId
              return (
                <li key={item.id}>
                  <Link
                    to={`/learn/${moduleId}/lessons/${item.id}`}
                    aria-current={current ? 'page' : undefined}
                    className={`flex min-h-11 items-center gap-2.5 rounded-xl px-2 py-2 text-sm transition-colors ${
                      current ? 'bg-brand-50 font-extrabold text-brand-800' : 'font-semibold text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                        done ? 'bg-emerald-500 text-white' : current ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                      aria-hidden="true"
                    >
                      {done ? <Icon name="check" className="size-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    {done && <span className="sr-only">Completed:</span>}
                    <span>{item.title}</span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </div>
      </aside>

      <article className="order-1 min-w-0 rounded-3xl border border-slate-200/80 bg-white shadow-sm lg:order-2">
        <div className="border-b border-slate-100 px-5 pt-6 pb-5 sm:px-10 sm:pt-9">
          <p className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-extrabold text-brand-800">
            Lesson {index + 1 || '–'} of {lessons?.length ?? '–'}
            <span className="text-brand-400" aria-hidden="true">•</span>
            <span className="inline-flex items-center gap-1">
              <Icon name="clock" className="size-3.5" />
              {formatMinutes(lesson.estimatedDuration)}
            </span>
          </p>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-900 sm:text-[2rem]">{lesson.title}</h1>
          {lesson.description && <p className="mt-2 text-lg text-slate-600">{lesson.description}</p>}
        </div>

        <div className="px-5 py-7 sm:px-10">
          <div className="max-w-[68ch] text-[1.05rem] leading-[1.75]">
            <LessonContent lesson={lesson} />
          </div>

          {saveError && (
            <div className="mt-6">
              <Alert variant="error">{saveError}</Alert>
            </div>
          )}

          {isLearner && (
            <div
              className={`mt-9 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 ring-1 ${
                isCompleted ? 'bg-emerald-50 ring-emerald-200' : 'bg-slate-50 ring-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex size-10 items-center justify-center rounded-full ${isCompleted ? 'animate-pop bg-emerald-500 text-white' : 'bg-white text-slate-400 ring-1 ring-slate-200'}`}
                >
                  <Icon name={isCompleted ? 'check' : 'bookmark'} className="size-5" strokeWidth={isCompleted ? 3 : 2} />
                </span>
                <div>
                  <p className="font-extrabold text-slate-900">{isCompleted ? 'Lesson completed. Nice work!' : 'Finished reading?'}</p>
                  <p className="text-sm text-slate-600">{isCompleted ? 'Your progress is saved.' : 'Mark it complete to track your progress.'}</p>
                </div>
              </div>
              <Button variant={isCompleted ? 'secondary' : 'primary'} icon={isCompleted ? 'refresh' : 'check'} onClick={toggleCompleted} isLoading={isSaving}>
                {isCompleted ? 'Completed (undo)' : 'Mark as completed'}
              </Button>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
            <div>
              {previous && (
                <ButtonLink to={`/learn/${moduleId}/lessons/${previous.id}`} variant="secondary" icon="arrowLeft">
                  Previous
                </ButtonLink>
              )}
            </div>
            {next ? (
              <ButtonLink to={`/learn/${moduleId}/lessons/${next.id}`} variant={isCompleted || !isLearner ? 'primary' : 'secondary'} iconRight="arrowRight">
                Next lesson
              </ButtonLink>
            ) : (
              <ButtonLink to={`/learn/${moduleId}`} variant={isCompleted || !isLearner ? 'primary' : 'secondary'} iconRight="flag">
                Finish
              </ButtonLink>
            )}
          </div>
        </div>
      </article>
    </div>
  )
}
