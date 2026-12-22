import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { useAuth } from '../features/auth/useAuth'
import { LessonContent } from '../features/learning/components/LessonContent'
import { ProgressBar } from '../features/learning/components/ProgressBar'
import { getSavedModule } from '../features/offline/offlineStore'
import { useOffline } from '../features/offline/useOffline'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../i18n/useI18n'

/**
 * Reads a saved module from this device, one lesson at a time. Marking a
 * lesson completed works offline: it's queued and synced later.
 */
export function OfflineModulePage() {
  const { t } = useI18n()
  const { moduleId } = useParams()
  const { user } = useAuth()
  const { recordCompletion } = useOffline()
  const [bundle, setBundle] = useState(undefined)
  const [index, setIndex] = useState(0)
  const [error, setError] = useState('')
  useDocumentTitle(bundle?.module?.title ?? t('offline.savedModulesTitle'))

  useEffect(() => {
    let cancelled = false
    getSavedModule(user.id, moduleId)
      .then((saved) => !cancelled && setBundle(saved))
      .catch(() => !cancelled && setBundle(null))
    return () => {
      cancelled = true
    }
  }, [user.id, moduleId])

  if (bundle === undefined) return null
  if (!bundle) {
    return (
      <div className="space-y-4">
        <Alert variant="info">{t('offline.notSaved')}</Alert>
        <Link to="/offline" className="font-semibold text-brand-600">{t('offline.savedModulesTitle')}</Link>
      </div>
    )
  }

  const lesson = bundle.lessons[index]
  const completed = new Set(bundle.progress?.completedLessons ?? [])
  const isLearner = user.role === 'student' || user.role === 'teacher'

  const toggle = async () => {
    setError('')
    try {
      const { progress } = await recordCompletion({
        moduleId,
        lessonId: lesson.id,
        completed: !completed.has(lesson.id),
        progress: bundle.progress,
      })
      setBundle((current) => ({ ...current, progress }))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/offline" className="text-sm font-semibold text-brand-600">← {t('offline.savedModulesTitle')}</Link>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">{bundle.module.title}</h1>
        {bundle.progress && <div className="mt-3 max-w-md"><ProgressBar value={bundle.progress.completionPercentage} /></div>}
      </div>
      <nav aria-label="Lessons" className="flex flex-wrap gap-2">
        {bundle.lessons.map((item, i) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setIndex(i)}
            aria-current={i === index ? 'page' : undefined}
            className={`min-h-11 rounded-lg border px-3 text-sm ${i === index ? 'border-brand-600 bg-brand-50 font-semibold text-brand-800' : 'border-slate-200 bg-white text-slate-700'}`}
          >
            {completed.has(item.id) ? '✓ ' : ''}
            {i + 1}. {item.title}
          </button>
        ))}
      </nav>
      {lesson && (
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-8">
          <h2 className="text-2xl font-bold text-slate-900">{lesson.title}</h2>
          <div className="mt-6">
            <LessonContent lesson={lesson} />
          </div>
          {error && <div className="mt-6"><Alert variant="error">{error}</Alert></div>}
          {isLearner && (
            <div className="mt-8 border-t border-slate-200 pt-6">
              <Button variant={completed.has(lesson.id) ? 'secondary' : 'primary'} onClick={toggle}>
                {completed.has(lesson.id) ? '✓ Completed (undo)' : 'Mark as completed'}
              </Button>
            </div>
          )}
        </article>
      )}
    </div>
  )
}
