import { useCallback, useState } from 'react'
import { RequiresConnection } from '../features/offline/RequiresConnection'
import { useOffline } from '../features/offline/useOffline'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { formatMinutes } from '../features/learning/constants'
import { quizzesApi } from '../features/quizzes/api/quizzesApi'
import { formatDateTime } from '../features/quizzes/constants'
import { AttemptStatusBadge, PassBadge } from '../features/quizzes/components/QuizBadges'
import { SourceReferencesList } from '../features/review/components/SourceReferencesList'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const noAttempts = () => Promise.resolve([])
const linkButton = 'inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 ring-inset hover:bg-slate-50'

export function QuizDetailPage() {
  const { online } = useOffline()
  const { quizId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const isLearner = user.role === ROLES.STUDENT || user.role === ROLES.TEACHER
  const isAdmin = user.role === ROLES.SUPER_ADMIN || user.role === ROLES.INSTITUTION_ADMIN

  const loadQuiz = useCallback((signal) => quizzesApi.get(quizId, signal), [quizId])
  const loadAttempts = useCallback((signal) => (isLearner ? quizzesApi.myAttemptsForQuiz(quizId, signal) : noAttempts()), [quizId, isLearner])
  const { data: quiz, error, isLoading } = useApiData(loadQuiz)
  const { data: attempts } = useApiData(loadAttempts)
  const [startError, setStartError] = useState('')
  const [isStarting, setIsStarting] = useState(false)
  useDocumentTitle(quiz?.title ?? 'Quiz')

  if (!quiz && isLoading) return <FullPageLoader label="Loading quiz…" />
  if (!quiz) {
    return (
      <div className="space-y-4">
        <Alert variant="error">{error?.message ?? 'This quiz is not available.'}</Alert>
        <Link to="/quizzes" className="text-sm font-semibold text-brand-600">← All quizzes</Link>
      </div>
    )
  }

  const mine = quiz.myAttempts
  const start = async () => {
    setIsStarting(true)
    setStartError('')
    try {
      const attempt = await quizzesApi.start(quiz.id)
      navigate(`/quiz-attempts/${attempt.id}`)
    } catch (err) {
      setStartError(err.message)
      setIsStarting(false)
    }
  }

  const facts = [
    ['Questions', quiz.questionCount],
    ['Total marks', quiz.totalMarks],
    ['Time limit', quiz.timeLimitMinutes ? formatMinutes(quiz.timeLimitMinutes) : 'No limit'],
    ['Pass mark', `${quiz.passingScore}%`],
    ['Attempts allowed', quiz.maxAttempts],
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/quizzes" className="text-sm font-semibold text-brand-600 hover:text-brand-700">← All quizzes</Link>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-500">
          <Link to={`/learn/${quiz.learningModule}`} className="hover:underline">{quiz.moduleTitle ?? 'Learning module'}</Link>
          {quiz.status === 'draft' && ' · Draft'}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{quiz.title}</h1>
        {quiz.description && <p className="mt-3 whitespace-pre-line text-slate-700">{quiz.description}</p>}

        <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {facts.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-50 p-3">
              <dt className="text-xs font-medium text-slate-500">{label}</dt>
              <dd className="mt-1 text-lg font-semibold text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>

        {isLearner && (
          <div className="mt-6 space-y-3">
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
              <li>Each question has one correct answer. Your answers are saved as you go.</li>
              {quiz.timeLimitMinutes ? (
                <li>The timer starts when you begin. When time runs out, the answers you saved are submitted automatically.</li>
              ) : (
                <li>There is no time limit.</li>
              )}
              <li>After submitting you'll see the correct answers and explanations.</li>
            </ul>
            {startError && <Alert variant="error">{startError}</Alert>}
            <RequiresConnection />
            <div className="flex flex-wrap items-center gap-3">
              {mine?.inProgressAttemptId ? (
                <Link to={`/quiz-attempts/${mine.inProgressAttemptId}`} className="inline-flex items-center rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700">
                  Continue attempt
                </Link>
              ) : mine?.remaining > 0 ? (
                <Button onClick={start} isLoading={isStarting} loadingText="Starting…" disabled={!online}>
                  {mine.used > 0 ? 'Try again' : 'Start quiz'}
                </Button>
              ) : (
                <p className="text-sm font-medium text-slate-700">You've used all your attempts for this quiz.</p>
              )}
              <span className="text-sm text-slate-500">{mine?.remaining ?? quiz.maxAttempts} of {quiz.maxAttempts} attempts left</span>
            </div>
          </div>
        )}

        {isAdmin && (
          <div className="mt-6 flex flex-wrap gap-3">
            {quiz.canManage && <Link to={`/manage/quizzes/${quiz.id}`} className={linkButton}>Edit quiz</Link>}
            <Link to={`/manage/quizzes/${quiz.id}/results`} className={linkButton}>View results</Link>
          </div>
        )}
      </section>

      {isLearner && attempts?.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="my-attempts">
          <h2 id="my-attempts" className="text-lg font-semibold text-slate-900">Your attempts</h2>
          <ul className="mt-3 divide-y divide-slate-100">
            {attempts.map((attempt) => (
              <li key={attempt.id}>
                <Link to={`/quiz-attempts/${attempt.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-slate-50">
                  <span className="text-sm text-slate-700">
                    Attempt {attempt.attemptNumber} · {formatDateTime(attempt.submittedAt ?? attempt.startedAt)}
                  </span>
                  <span className="flex items-center gap-2 text-sm">
                    {attempt.status === 'in_progress' ? <AttemptStatusBadge status="in_progress" /> : <><span className="font-semibold">{attempt.percentage}%</span><PassBadge passed={attempt.passed} /></>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SourceReferencesList references={quiz.sourceReferences} />
    </div>
  )
}
