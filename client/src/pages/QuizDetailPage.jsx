import { useCallback, useState } from 'react'
import { RequiresConnection } from '../features/offline/RequiresConnection'
import { useOffline } from '../features/offline/useOffline'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button, ButtonLink } from '../components/ui/Button'
import { CardHeader } from '../components/ui/Card'
import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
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
        <ButtonLink to="/quizzes" variant="secondary" icon="arrowLeft">All quizzes</ButtonLink>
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
    ['Questions', quiz.questionCount, 'list'],
    ['Total marks', quiz.totalMarks, 'star'],
    ['Time limit', quiz.timeLimitMinutes ? formatMinutes(quiz.timeLimitMinutes) : 'No limit', 'clock'],
    ['Pass mark', `${quiz.passingScore}%`, 'target'],
    ['Attempts allowed', quiz.maxAttempts, 'refresh'],
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader back={{ to: '/quizzes', label: 'All quizzes' }} title={quiz.title} icon="quiz">
        <p className="text-sm font-semibold text-slate-600">
          From{' '}
          <Link to={`/learn/${quiz.learningModule}`} className="font-bold text-brand-700 hover:underline">
            {quiz.moduleTitle ?? 'Learning module'}
          </Link>
          {quiz.status === 'draft' && ' · Draft'}
        </p>
      </PageHeader>
      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
        {quiz.description && <p className="text-[1.05rem] whitespace-pre-line text-slate-700">{quiz.description}</p>}

        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {facts.map(([label, value, icon]) => (
            <div key={label} className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70">
              <dt className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                <Icon name={icon} className="size-3.5" />
                {label}
              </dt>
              <dd className="mt-1 text-lg font-black text-slate-900">{value ?? '∞'}</dd>
            </div>
          ))}
        </dl>

        {isLearner && (
          <div className="mt-6 space-y-3">
            <ul className="space-y-2 rounded-2xl bg-brand-50/60 p-4 text-sm font-semibold text-slate-700 ring-1 ring-brand-100">
              {[
                'Each question has one correct answer. Your answers are saved as you go.',
                quiz.timeLimitMinutes
                  ? 'The timer starts when you begin. When time runs out, the answers you saved are submitted automatically.'
                  : 'There is no time limit.',
                "After submitting you'll see the correct answers and explanations.",
              ].map((rule) => (
                <li key={rule} className="flex gap-2.5">
                  <Icon name="checkCircle" className="mt-0.5 size-4.5 text-brand-600" />
                  {rule}
                </li>
              ))}
            </ul>
            {startError && <Alert variant="error">{startError}</Alert>}
            <RequiresConnection />
            <div className="flex flex-wrap items-center gap-3">
              {mine?.inProgressAttemptId ? (
                <ButtonLink to={`/quiz-attempts/${mine.inProgressAttemptId}`} size="lg" icon="play">
                  Continue attempt
                </ButtonLink>
              ) : mine?.remaining > 0 ? (
                <Button size="lg" icon="play" onClick={start} isLoading={isStarting} loadingText="Starting…" disabled={!online}>
                  {mine.used > 0 ? 'Try again' : 'Start quiz'}
                </Button>
              ) : (
                <p className="text-sm font-medium text-slate-700">You've used all your attempts for this quiz.</p>
              )}
              <span className="text-sm font-semibold text-slate-500">{mine?.remaining ?? quiz.maxAttempts} of {quiz.maxAttempts} attempts left</span>
            </div>
          </div>
        )}

        {isAdmin && (
          <div className="mt-6 flex flex-wrap gap-3">
            {quiz.canManage && <ButtonLink to={`/manage/quizzes/${quiz.id}`} variant="secondary" icon="pencil">Edit quiz</ButtonLink>}
            <ButtonLink to={`/manage/quizzes/${quiz.id}/results`} variant="secondary" icon="chart">View results</ButtonLink>
          </div>
        )}
      </section>

      {isLearner && attempts?.length > 0 && (
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm" aria-labelledby="my-attempts">
          <CardHeader id="my-attempts" title="Your attempts" icon="history" />
          <ul className="mt-3 divide-y divide-slate-100">
            {attempts.map((attempt) => (
              <li key={attempt.id}>
                <Link to={`/quiz-attempts/${attempt.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-3 hover:bg-slate-50">
                  <span className="text-sm font-semibold text-slate-700">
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
