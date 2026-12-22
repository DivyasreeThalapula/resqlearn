import { useCallback, useState } from 'react'
import { RequiresConnection } from '../features/offline/RequiresConnection'
import { useOffline } from '../features/offline/useOffline'
import { Link, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { quizzesApi } from '../features/quizzes/api/quizzesApi'
import { OPTION_LETTERS } from '../features/quizzes/constants'
import { AttemptResult } from '../features/quizzes/components/AttemptResult'
import { QuizTimer } from '../features/quizzes/components/QuizTimer'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** Answering an attempt in progress. Every choice is saved to the server immediately. */
function TakeQuiz({ attempt, quizTitle, onFinished }) {
  const [answers, setAnswers] = useState(attempt.answers)
  const [index, setIndex] = useState(0)
  const [saveState, setSaveState] = useState('idle') // idle | saving | saved | error
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const question = attempt.questions[index]
  const answeredCount = attempt.questions.filter((q) => answers[q.id]).length
  const total = attempt.questions.length

  // Answers are saved and marked on the server, so this needs a connection (issue #15).
  const { online } = useOffline()
  const submit = useCallback(async () => {
    setIsSubmitting(true)
    setError('')
    try {
      onFinished(await quizzesApi.submit(attempt.id))
    } catch (err) {
      // Already submitted, or time ran out: show whatever the server has now.
      if (err.status === 409) onFinished(await quizzesApi.attempt(attempt.id))
      else {
        setError(err.message)
        setIsSubmitting(false)
      }
    }
  }, [attempt.id, onFinished])

  const choose = async (optionId) => {
    const previous = answers[question.id]
    setAnswers((current) => ({ ...current, [question.id]: optionId }))
    setSaveState('saving')
    try {
      setAnswers(await quizzesApi.saveAnswer(attempt.id, question.id, optionId))
      setSaveState('saved')
    } catch (err) {
      if (err.status === 409) return submit() // time is up or already submitted
      setAnswers((current) => ({ ...current, [question.id]: previous }))
      setSaveState('error')
      setError(err.message)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{quizTitle ?? 'Quiz'} · Attempt {attempt.attemptNumber}</p>
          <p className="text-sm font-medium text-slate-700">
            {answeredCount} of {total} answered
          </p>
        </div>
        {attempt.expiresAt && <QuizTimer expiresAt={attempt.expiresAt} serverNow={attempt.serverNow} onExpire={submit} />}
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answeredCount}>
        <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(answeredCount / total) * 100}%` }} />
      </div>

      <nav aria-label="Questions" className="flex flex-wrap gap-2">
        {attempt.questions.map((q, i) => (
          <button
            key={q.id}
            type="button"
            onClick={() => setIndex(i)}
            aria-current={i === index ? 'step' : undefined}
            aria-label={`Question ${i + 1}${answers[q.id] ? ', answered' : ''}`}
            className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-sm font-semibold ring-1 ring-inset ${
              i === index ? 'bg-brand-600 text-white ring-brand-600' : answers[q.id] ? 'bg-brand-50 text-brand-800 ring-brand-200' : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50'
            }`}
          >
            {i + 1}
          </button>
        ))}
      </nav>

      {error && <Alert variant="error">{error}</Alert>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="question-text">
        <p className="text-sm text-slate-500">
          Question {index + 1} of {total} · {question.marks} {question.marks === 1 ? 'mark' : 'marks'}
        </p>
        <h1 id="question-text" className="mt-2 text-xl font-semibold whitespace-pre-line text-slate-900">
          {question.text}
        </h1>
        <fieldset className="mt-5 space-y-3" disabled={isSubmitting || !online}>
          <legend className="sr-only">Choose one answer</legend>
          {question.options.map((option, i) => {
            const checked = answers[question.id] === option.id
            return (
              <label
                key={option.id}
                className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${checked ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'}`}
              >
                <input type="radio" name={`q-${question.id}`} value={option.id} checked={checked} onChange={() => choose(option.id)} className="mt-0.5 size-4 border-slate-300 text-brand-600" />
                <span className="text-slate-800">
                  <span className="font-semibold">{OPTION_LETTERS[i]}.</span> {option.text}
                </span>
              </label>
            )
          })}
        </fieldset>
        <p className="mt-3 h-5 text-xs text-slate-500" aria-live="polite">
          {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Answer saved' : ''}
        </p>
      </section>

      <RequiresConnection />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" onClick={() => setIndex((i) => i - 1)} disabled={index === 0}>
          ← Previous
        </Button>
        <div className="flex flex-wrap gap-3">
          {index < total - 1 && (
            <Button variant="secondary" onClick={() => setIndex((i) => i + 1)}>
              Next →
            </Button>
          )}
          <Button onClick={() => setConfirming(true)} isLoading={isSubmitting} loadingText="Submitting…" disabled={!online}>
            Submit quiz
          </Button>
        </div>
      </div>

      {confirming && (
        <ConfirmDialog
          title="Submit your answers?"
          message={
            answeredCount < total
              ? `You have answered ${answeredCount} of ${total} questions. Unanswered questions score 0. You can't change answers after submitting.`
              : "You can't change your answers after submitting."
          }
          confirmLabel="Submit quiz"
          danger={false}
          onConfirm={submit}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  )
}

export function QuizAttemptPage() {
  const { attemptId } = useParams()
  const loadAttempt = useCallback((signal) => quizzesApi.attempt(attemptId, signal), [attemptId])
  const { data: loaded, error, isLoading } = useApiData(loadAttempt)
  const [finished, setFinished] = useState(null)
  const attempt = finished?.id === attemptId ? finished : loaded
  const quizId = attempt?.quiz
  const loadQuiz = useCallback((signal) => (quizId ? quizzesApi.get(quizId, signal).catch(() => null) : Promise.resolve(null)), [quizId])
  const { data: quiz } = useApiData(loadQuiz)
  useDocumentTitle(attempt?.status === 'in_progress' ? 'Quiz in progress' : 'Quiz result')

  if (!attempt && isLoading) return <FullPageLoader label="Loading attempt…" />
  if (!attempt) return <Alert variant="error">{error?.message ?? 'This attempt is not available.'}</Alert>

  if (attempt.status === 'in_progress') {
    return <TakeQuiz key={attempt.id} attempt={attempt} quizTitle={quiz?.title} onFinished={setFinished} />
  }
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap gap-4 text-sm font-semibold">
        {quiz && <Link to={`/quizzes/${quiz.id}`} className="text-brand-600 hover:text-brand-700">← {quiz.title}</Link>}
        <Link to="/quiz-attempts" className="text-brand-600 hover:text-brand-700">My results</Link>
      </div>
      <AttemptResult attempt={attempt} quizTitle={quiz?.title} />
    </div>
  )
}
