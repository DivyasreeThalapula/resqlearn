import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { learningApi } from '../features/learning/api/learningApi'
import { ModuleStatusBadge, ScopeBadge } from '../features/learning/components/LearningBadges'
import { LessonManager } from '../features/learning/components/LessonManager'
import { ModuleForm } from '../features/learning/components/ModuleForm'
import { ModuleQuizzes } from '../features/quizzes/components/ModuleQuizzes'
import { ModuleSimulations } from '../features/simulations/components/ModuleSimulations'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

function NewModule() {
  useDocumentTitle('New module')
  const { user } = useAuth()
  const navigate = useNavigate()

  const create = async (payload) => {
    const module = await learningApi.create(payload)
    navigate(`/manage/modules/${module.id}`, { state: { notice: `"${module.title}" was created as a draft. Add lessons, then publish it.` } })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link to="/manage/modules" className="text-sm font-semibold text-brand-600 hover:text-brand-700">← Modules</Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">New module</h1>
        {user.role === ROLES.INSTITUTION_ADMIN && (
          <p className="mt-1 text-sm text-slate-600">This module will be visible only to your institution once published.</p>
        )}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <ModuleForm
          chooseAudience={user.role === ROLES.SUPER_ADMIN}
          onSubmit={create}
          onCancel={() => navigate('/manage/modules')}
          submitLabel="Create module"
        />
      </section>
    </div>
  )
}

function EditModule({ moduleId }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [notice, setNotice] = useState(location.state?.notice ?? '')
  const [actionError, setActionError] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [confirm, setConfirm] = useState(null) // 'delete' | 'unpublish'
  const [isChangingStatus, setIsChangingStatus] = useState(false)

  const loadModule = useCallback((signal) => learningApi.get(moduleId, signal), [moduleId])
  const loadLessons = useCallback((signal) => learningApi.lessons(moduleId, signal), [moduleId])
  const { data: loadedModule, error, isLoading } = useApiData(loadModule)
  const { data: loadedLessons } = useApiData(loadLessons)
  const [moduleOverride, setModuleOverride] = useState(null)
  const [lessonsOverride, setLessonsOverride] = useState(null)
  const module = moduleOverride?.id === moduleId ? moduleOverride : loadedModule
  const lessons = lessonsOverride ?? loadedLessons ?? []
  useDocumentTitle(module ? `Edit ${module.title}` : 'Edit module')

  if (!module && isLoading) return <FullPageLoader label="Loading module…" />
  if (!module) return <Alert variant="error">{error?.message ?? 'Module not found.'}</Alert>
  if (!module.canManage) {
    return (
      <div className="space-y-4">
        <Alert variant="info">You can view this module but not change it.</Alert>
        <Link to={`/learn/${module.id}`} className="text-sm font-semibold text-brand-600">Open module →</Link>
      </div>
    )
  }

  const save = async (payload) => {
    setModuleOverride(await learningApi.update(module.id, payload))
    setIsEditing(false)
    setNotice('Module details saved.')
  }

  const setStatus = async (status) => {
    setIsChangingStatus(true)
    setActionError('')
    try {
      setModuleOverride(await learningApi.setStatus(module.id, status))
      setNotice(status === 'published' ? 'Module published. Learners can now see it.' : 'Module moved back to draft. Learners can no longer see it.')
    } catch (err) {
      setActionError(err.message)
    } finally {
      setIsChangingStatus(false)
    }
  }

  const isPublished = module.status === 'published'

  return (
    <div className="space-y-6">
      <Link to="/manage/modules" className="text-sm font-semibold text-brand-600 hover:text-brand-700">← Modules</Link>
      {notice && <Alert variant="success">{notice}</Alert>}
      {actionError && <Alert variant="error">{actionError}</Alert>}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ModuleStatusBadge status={module.status} />
              <ScopeBadge scope={module.scope} />
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{module.title}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/learn/${module.id}`}
              className="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 ring-inset hover:bg-slate-50"
            >
              Preview
            </Link>
            <Button variant="secondary" onClick={() => setIsEditing((v) => !v)}>
              {isEditing ? 'Close editor' : 'Edit details'}
            </Button>
            {isPublished ? (
              <Button variant="secondary" onClick={() => setConfirm('unpublish')}>Move to draft</Button>
            ) : (
              <Button onClick={() => setStatus('published')} isLoading={isChangingStatus} disabled={lessons.length === 0} title={lessons.length === 0 ? 'Add a lesson first' : undefined}>
                Publish
              </Button>
            )}
            <Button variant="secondary" className="text-red-700" onClick={() => setConfirm('delete')}>Delete</Button>
          </div>
        </div>
        {!isPublished && lessons.length === 0 && (
          <p className="mt-3 text-sm text-slate-600">Add at least one lesson to publish this module.</p>
        )}
        {isEditing && (
          <div className="mt-6 border-t border-slate-200 pt-6">
            <ModuleForm module={module} onSubmit={save} onCancel={() => setIsEditing(false)} submitLabel="Save details" />
          </div>
        )}
      </section>

      <LessonManager moduleId={module.id} lessons={lessons} isPublished={isPublished} onLessonsChanged={setLessonsOverride} />

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Quizzes</h2>
          <p className="text-sm text-slate-600">Quizzes in this module reach the same learners as the module.</p>
        </div>
        <Link
          to={`/manage/quizzes/new?module=${module.id}`}
          className="inline-flex items-center justify-center rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
        >
          Add quiz
        </Link>
      </section>
      <ModuleQuizzes moduleId={module.id} publishedOnly={false} title="This module's quizzes" />

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Simulations</h2>
          <p className="text-sm text-slate-600">Branching simulations in this module reach the same learners as the module.</p>
        </div>
        <Link
          to={`/manage/simulations/new?module=${module.id}`}
          className="inline-flex items-center justify-center rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
        >
          Add simulation
        </Link>
      </section>
      <ModuleSimulations moduleId={module.id} publishedOnly={false} title="This module's simulations" />

      {confirm === 'unpublish' && (
        <ConfirmDialog
          title="Move this module back to draft?"
          message="Learners will no longer see it. Their progress is kept and returns if you publish it again."
          confirmLabel="Move to draft"
          onConfirm={async () => {
            await learningApi.setStatus(module.id, 'draft').then(setModuleOverride)
            setNotice('Module moved back to draft. Learners can no longer see it.')
          }}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm === 'delete' && (
        <ConfirmDialog
          title={`Delete "${module.title}"?`}
          message="The module, all of its lessons and every learner's progress in it are deleted permanently. This can't be undone."
          confirmLabel="Delete module"
          onConfirm={async () => {
            await learningApi.remove(module.id)
            navigate('/manage/modules', { replace: true })
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  )
}

export function ModuleEditorPage() {
  const { moduleId } = useParams()
  return moduleId ? <EditModule key={moduleId} moduleId={moduleId} /> : <NewModule />
}
