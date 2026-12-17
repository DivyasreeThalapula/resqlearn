import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { formatMinutes } from '../features/learning/constants'
import { ModuleStatusBadge, ScopeBadge } from '../features/learning/components/LearningBadges'
import { quizzesApi } from '../features/quizzes/api/quizzesApi'
import { QuestionManager } from '../features/quizzes/components/QuestionManager'
import { QuizForm } from '../features/quizzes/components/QuizForm'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const linkButton = 'inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 ring-inset hover:bg-slate-50'

function NewQuiz() {
  useDocumentTitle('New quiz')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const create = async (payload) => {
    const quiz = await quizzesApi.create(payload)
    navigate(`/manage/quizzes/${quiz.id}`, { state: { notice: `"${quiz.title}" was created as a draft. Add questions, then publish it.` } })
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link to="/manage/quizzes" className="text-sm font-semibold text-brand-600 hover:text-brand-700">← Quizzes</Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">New quiz</h1>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <QuizForm defaultModuleId={searchParams.get('module') ?? ''} onSubmit={create} onCancel={() => navigate('/manage/quizzes')} submitLabel="Create quiz" />
      </section>
    </div>
  )
}

function EditQuiz({ quizId }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [notice, setNotice] = useState(location.state?.notice ?? '')
  const [actionError, setActionError] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [confirm, setConfirm] = useState(null) // 'delete' | 'unpublish'
  const [isPublishing, setIsPublishing] = useState(false)

  const loadQuiz = useCallback((signal) => quizzesApi.get(quizId, signal), [quizId])
  const loadQuestions = useCallback((signal) => quizzesApi.questions(quizId, signal).catch(() => []), [quizId])
  const { data: loadedQuiz, error, isLoading } = useApiData(loadQuiz)
  const { data: loadedQuestions } = useApiData(loadQuestions)
  const [quizOverride, setQuizOverride] = useState(null)
  const [questionsOverride, setQuestionsOverride] = useState(null)
  const quiz = quizOverride ? { ...loadedQuiz, ...quizOverride } : loadedQuiz
  const questions = questionsOverride ?? loadedQuestions ?? []
  useDocumentTitle(quiz ? `Edit ${quiz.title}` : 'Edit quiz')

  if (!quiz && isLoading) return <FullPageLoader label="Loading quiz…" />
  if (!quiz) return <Alert variant="error">{error?.message ?? 'Quiz not found.'}</Alert>
  if (!quiz.canManage) {
    return (
      <div className="space-y-4">
        <Alert variant="info">You can view this quiz but not change it.</Alert>
        <Link to={`/quizzes/${quiz.id}`} className="text-sm font-semibold text-brand-600">Open quiz →</Link>
      </div>
    )
  }

  const isPublished = quiz.status === 'published'
  const setStatus = async (status) => {
    setActionError('')
    setIsPublishing(true)
    try {
      setQuizOverride({ ...(await quizzesApi.setStatus(quiz.id, status)), isLocked: quiz.isLocked })
      setNotice(status === 'published' ? 'Quiz published. Learners can now take it.' : 'Quiz moved back to draft.')
    } catch (err) {
      setActionError(err.message)
    } finally {
      setIsPublishing(false)
    }
  }

  return (
    <div className="space-y-6">
      <Link to="/manage/quizzes" className="text-sm font-semibold text-brand-600 hover:text-brand-700">← Quizzes</Link>
      {notice && <Alert variant="success">{notice}</Alert>}
      {actionError && <Alert variant="error">{actionError}</Alert>}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ModuleStatusBadge status={quiz.status} />
              <ScopeBadge scope={quiz.scope} />
              {quiz.isLocked && <span className="text-xs font-medium text-slate-500">🔒 Locked (has attempts)</span>}
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{quiz.title}</h1>
            <p className="mt-1 text-sm text-slate-600">
              Module: <Link to={`/learn/${quiz.learningModule}`} className="text-brand-700 hover:underline">{quiz.moduleTitle}</Link> · pass at {quiz.passingScore}% · {quiz.maxAttempts} attempts ·{' '}
              {quiz.timeLimitMinutes ? formatMinutes(quiz.timeLimitMinutes) : 'no time limit'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/manage/quizzes/${quiz.id}/results`} className={linkButton}>Results</Link>
            <Button variant="secondary" onClick={() => setIsEditing((v) => !v)}>{isEditing ? 'Close editor' : 'Edit details'}</Button>
            {isPublished ? (
              <Button variant="secondary" onClick={() => setConfirm('unpublish')}>Move to draft</Button>
            ) : (
              <Button onClick={() => setStatus('published')} isLoading={isPublishing} disabled={questions.length === 0}>Publish</Button>
            )}
            {!quiz.isLocked && <Button variant="secondary" className="text-red-700" onClick={() => setConfirm('delete')}>Delete</Button>}
          </div>
        </div>
        {isEditing && (
          <div className="mt-6 border-t border-slate-200 pt-6">
            <QuizForm
              quiz={quiz}
              isLocked={quiz.isLocked}
              onSubmit={async (payload) => {
                setQuizOverride({ ...(await quizzesApi.update(quiz.id, payload)), isLocked: quiz.isLocked })
                setIsEditing(false)
                setNotice('Quiz details saved.')
              }}
              onCancel={() => setIsEditing(false)}
              submitLabel="Save details"
            />
          </div>
        )}
      </section>

      <QuestionManager
        quiz={quiz}
        questions={questions}
        isLocked={quiz.isLocked}
        onChanged={(nextQuestions, nextQuiz) => {
          setQuestionsOverride(nextQuestions)
          if (nextQuiz) setQuizOverride({ ...nextQuiz, isLocked: quiz.isLocked })
        }}
      />

      {confirm === 'unpublish' && (
        <ConfirmDialog
          title="Move this quiz back to draft?"
          message="Learners will no longer see it, and attempts in progress can't be finished while it's a draft. Existing results are kept."
          confirmLabel="Move to draft"
          onConfirm={async () => {
            setQuizOverride({ ...(await quizzesApi.setStatus(quiz.id, 'draft')), isLocked: quiz.isLocked })
            setNotice('Quiz moved back to draft.')
          }}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm === 'delete' && (
        <ConfirmDialog
          title={`Delete "${quiz.title}"?`}
          message="The quiz and its questions are deleted permanently. This can't be undone."
          confirmLabel="Delete quiz"
          onConfirm={async () => {
            await quizzesApi.remove(quiz.id)
            navigate('/manage/quizzes', { replace: true })
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  )
}

export function QuizEditorPage() {
  const { quizId } = useParams()
  return quizId ? <EditQuiz key={quizId} quizId={quizId} /> : <NewQuiz />
}
