import { useCallback } from 'react'
import { SaveOfflineButton } from '../features/offline/SaveOfflineButton'
import { Link, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { learningApi } from '../features/learning/api/learningApi'
import { CONTENT_TYPES, formatMinutes, labelOf } from '../features/learning/constants'
import { CategoryBadge, DifficultyBadge, ModuleStatusBadge } from '../features/learning/components/LearningBadges'
import { ModuleThumbnail } from '../features/learning/components/ModuleThumbnail'
import { ProgressBar } from '../features/learning/components/ProgressBar'
import { ModuleQuizzes } from '../features/quizzes/components/ModuleQuizzes'
import { SourceReferencesList } from '../features/review/components/SourceReferencesList'
import { ModuleSimulations } from '../features/simulations/components/ModuleSimulations'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const primaryLink =
  'inline-flex items-center justify-center rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700'

export function ModulePage() {
  const { moduleId } = useParams()
  const { user } = useAuth()
  const isLearner = user.role === ROLES.STUDENT || user.role === ROLES.TEACHER

  const loadModule = useCallback((signal) => learningApi.get(moduleId, signal), [moduleId])
  const loadLessons = useCallback((signal) => learningApi.lessons(moduleId, signal), [moduleId])
  const loadProgress = useCallback(
    (signal) => (isLearner ? learningApi.progress(moduleId, signal) : Promise.resolve(null)),
    [moduleId, isLearner],
  )
  const { data: module, error, isLoading } = useApiData(loadModule)
  const { data: lessons } = useApiData(loadLessons)
  const { data: progress } = useApiData(loadProgress)
  useDocumentTitle(module?.title ?? 'Module')

  if (!module && isLoading) return <FullPageLoader label="Loading module…" />
  if (!module) {
    return (
      <div className="space-y-4">
        <Alert variant="error">{error?.message ?? 'This module is not available.'}</Alert>
        <Link to="/learn" className="text-sm font-semibold text-brand-600">← All modules</Link>
      </div>
    )
  }

  const completed = new Set(progress?.completedLessons ?? [])
  const firstLesson = lessons?.[0]
  const resumeId = progress?.lastAccessedLesson ?? firstLesson?.id
  const started = Boolean(progress?.lastAccessedLesson)

  return (
    <div className="space-y-6">
      <Link to="/learn" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
        ← All modules
      </Link>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <ModuleThumbnail module={module} className="h-44 sm:h-56" />
        <div className="space-y-5 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={module.category} />
            <DifficultyBadge difficulty={module.difficulty} />
            {module.status === 'draft' && <ModuleStatusBadge status="draft" />}
            <span className="text-sm text-slate-500">
              {module.scope === 'global' ? 'Global module' : 'Institution module'} · {formatMinutes(module.estimatedDuration)}
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{module.title}</h1>
          <p className="max-w-3xl whitespace-pre-line text-slate-700">{module.description}</p>

          {module.learningObjectives.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold tracking-wide text-slate-900 uppercase">You will learn to</h2>
              <ul className="mt-2 space-y-1.5">
                {module.learningObjectives.map((objective) => (
                  <li key={objective} className="flex gap-2 text-slate-700">
                    <span className="text-emerald-600" aria-hidden="true">✓</span>
                    {objective}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {isLearner && progress && (
            <div className="max-w-md">
              <ProgressBar value={progress.completionPercentage} label={`${progress.completedCount} of ${progress.totalLessons} lessons completed`} />
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            {isLearner && module.status === 'published' && <SaveOfflineButton moduleId={module.id} />}
            {resumeId && (
              <Link to={`/learn/${module.id}/lessons/${resumeId}`} className={primaryLink}>
                {started ? 'Continue learning' : 'Start module'}
              </Link>
            )}
            {module.canManage && (
              <Link
                to={`/manage/modules/${module.id}`}
                className="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 ring-inset hover:bg-slate-50"
              >
                Edit module
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="lesson-list">
        <h2 id="lesson-list" className="text-lg font-semibold text-slate-900">
          Lessons
        </h2>
        {lessons?.length === 0 && <p className="mt-2 text-sm text-slate-600">This module has no lessons yet.</p>}
        <ol className="mt-4 divide-y divide-slate-100">
          {(lessons ?? []).map((lesson, index) => (
            <li key={lesson.id}>
              <Link to={`/learn/${module.id}/lessons/${lesson.id}`} className="flex items-center gap-4 rounded-lg px-2 py-3 hover:bg-slate-50">
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                    completed.has(lesson.id) ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-brand-700'
                  }`}
                  aria-hidden="true"
                >
                  {completed.has(lesson.id) ? '✓' : index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-slate-900">{lesson.title}</span>
                  <span className="block text-xs text-slate-500">
                    {labelOf(CONTENT_TYPES, lesson.contentType)} · {formatMinutes(lesson.estimatedDuration)}
                    {completed.has(lesson.id) && <span className="sr-only"> · completed</span>}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
      <ModuleQuizzes moduleId={module.id} />
      <ModuleSimulations moduleId={module.id} />
      <SourceReferencesList references={module.sourceReferences} />
    </div>
  )
}
