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
import { ProgressRing } from '../features/learning/components/ProgressBar'
import { ButtonLink } from '../components/ui/Button'
import { Card, CardHeader, IconTile } from '../components/ui/Card'
import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
import { ModuleQuizzes } from '../features/quizzes/components/ModuleQuizzes'
import { SourceReferencesList } from '../features/review/components/SourceReferencesList'
import { ModuleSimulations } from '../features/simulations/components/ModuleSimulations'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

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
        <ButtonLink to="/learn" variant="secondary" icon="arrowLeft">All modules</ButtonLink>
      </div>
    )
  }

  const completed = new Set(progress?.completedLessons ?? [])
  const firstLesson = lessons?.[0]
  const resumeId = progress?.lastAccessedLesson ?? firstLesson?.id
  const started = Boolean(progress?.lastAccessedLesson)

  const totalLessons = progress?.totalLessons ?? lessons?.length ?? 0
  const done = progress?.completionPercentage === 100

  return (
    <div className="space-y-6">
      <PageHeader back={{ to: '/learn', label: 'All modules' }} title={module.title}>
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={module.category} />
          <DifficultyBadge difficulty={module.difficulty} />
          {module.status === 'draft' && <ModuleStatusBadge status="draft" />}
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600">
            <Icon name="globe" className="size-4" />
            {module.scope === 'global' ? 'Global module' : 'Institution module'}
          </span>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600">
            <Icon name="clock" className="size-4" />
            {formatMinutes(module.estimatedDuration)}
          </span>
        </div>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="min-w-0 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
          <ModuleThumbnail module={module} className="h-40 sm:h-52" />
          <div className="space-y-6 p-6 sm:p-7">
            <p className="max-w-3xl text-[1.05rem] leading-relaxed whitespace-pre-line text-slate-700">{module.description}</p>
            {module.learningObjectives.length > 0 && (
              <div className="rounded-2xl bg-brand-50/70 p-5 ring-1 ring-brand-100">
                <h2 className="flex items-center gap-2 text-sm font-extrabold tracking-wide text-brand-800 uppercase">
                  <Icon name="target" className="size-4.5" />
                  You will learn to
                </h2>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {module.learningObjectives.map((objective) => (
                    <li key={objective} className="flex gap-2.5 font-semibold text-slate-800">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                        <Icon name="check" className="size-3.5" strokeWidth={3} />
                      </span>
                      {objective}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            {isLearner && progress ? (
              <div className="flex items-center gap-4">
                <ProgressRing value={progress.completionPercentage} size={72} label="Module progress" />
                <div>
                  <p className="font-extrabold text-slate-900">{done ? 'Module complete!' : started ? 'Keep going!' : 'Ready to start?'}</p>
                  <p className="text-sm text-slate-600">
                    {progress.completedCount} of {totalLessons} lessons completed
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <IconTile name="list" />
                <p className="font-extrabold text-slate-900">
                  {totalLessons} {totalLessons === 1 ? 'lesson' : 'lessons'}
                </p>
              </div>
            )}
            <div className="mt-5 flex flex-col gap-2.5">
              {resumeId && (
                <ButtonLink to={`/learn/${module.id}/lessons/${resumeId}`} size="lg" iconRight="arrowRight" className="w-full">
                  {done ? 'Review lessons' : started ? 'Continue learning' : 'Start module'}
                </ButtonLink>
              )}
              {isLearner && module.status === 'published' && <SaveOfflineButton moduleId={module.id} />}
              {module.canManage && (
                <ButtonLink to={`/manage/modules/${module.id}`} variant="secondary" icon="pencil" className="w-full">
                  Edit module
                </ButtonLink>
              )}
            </div>
          </div>
        </aside>
      </div>

      <Card as="section" aria-labelledby="lesson-list">
        <CardHeader id="lesson-list" title="Lessons" icon="list" description="Work through them in order, at your own pace." />
        {lessons?.length === 0 && <p className="mt-4 text-sm text-slate-600">This module has no lessons yet.</p>}
        <ol className="relative mt-5 space-y-1">
          {(lessons ?? []).map((lesson, index) => {
            const isDone = completed.has(lesson.id)
            const isCurrent = !isDone && lesson.id === resumeId && started
            return (
              <li key={lesson.id} className="relative">
                {index < (lessons?.length ?? 0) - 1 && (
                  <span className={`absolute top-12 left-[1.6rem] h-[calc(100%-2.25rem)] w-0.5 ${isDone ? 'bg-emerald-200' : 'bg-slate-200'}`} aria-hidden="true" />
                )}
                <Link
                  to={`/learn/${module.id}/lessons/${lesson.id}`}
                  className={`group relative flex items-center gap-4 rounded-2xl p-2.5 transition-colors ${isCurrent ? 'bg-brand-50' : 'hover:bg-slate-50'}`}
                >
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-black ring-4 ring-white ${
                      isDone ? 'bg-emerald-500 text-white' : isCurrent ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                    aria-hidden="true"
                  >
                    {isDone ? <Icon name="check" className="size-5" strokeWidth={3} /> : index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold text-slate-900 group-hover:text-brand-700">{lesson.title}</span>
                    <span className="block text-xs font-semibold text-slate-500">
                      {labelOf(CONTENT_TYPES, lesson.contentType)} · {formatMinutes(lesson.estimatedDuration)}
                      {isDone && <span className="sr-only"> · completed</span>}
                    </span>
                  </span>
                  {isCurrent && <span className="hidden text-xs font-extrabold text-brand-700 sm:inline">Up next</span>}
                  <Icon name="chevronRight" className="size-5 text-slate-400 group-hover:text-brand-600" />
                </Link>
              </li>
            )
          })}
        </ol>
      </Card>
      <ModuleQuizzes moduleId={module.id} />
      <ModuleSimulations moduleId={module.id} />
      <SourceReferencesList references={module.sourceReferences} />
    </div>
  )
}
