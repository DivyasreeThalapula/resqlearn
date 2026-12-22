import { useCallback, useState } from 'react'
import { RequiresConnection } from '../features/offline/RequiresConnection'
import { useOffline } from '../features/offline/useOffline'
import { useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button, ButtonLink } from '../components/ui/Button'
import { IconTile } from '../components/ui/Card'
import { Icon } from '../components/ui/Icon'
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
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <IconTile name="quiz" />
            <div className="min-w-0">
              <p className="truncate font-extrabold text-slate-900">{quizTitle ?? 'Quiz'}</p>
              <p className="text-sm font-semibold text-slate-500">
                Attempt {attempt.attemptNumber} · {answeredCount} of {total} answered
              </p>
            </div>
          </div>
          {attempt.expiresAt && <QuizTimer expiresAt={attempt.expiresAt} serverNow={attempt.serverNow} onExpire={submit} />}
        </div>

        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answeredCount}>
          <div className="h-full rounded-full bg-brand-500 transition-all duration-500" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>

        <nav aria-label="Questions" className="mt-4 flex flex-wrap gap-2">
          {attempt.questions.map((q, i) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-current={i === index ? 'step' : undefined}
              aria-label={`Question ${i + 1}${answers[q.id] ? ', answered' : ''}`}
              className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-sm font-black transition-all ${
                i === index
                  ? 'bg-brand-600 text-white shadow-sm ring-2 ring-brand-200 ring-offset-2'
                  : answers[q.id]
                    ? 'bg-brand-100 text-brand-800 hover:bg-brand-200'
                    : 'bg-white text-slate-600 ring-1 ring-slate-300 ring-inset hover:bg-slate-50'
              }`}
            >
              {answers[q.id] && i !== index ? <Icon name="check" className="size-4" strokeWidth={3} /> : i + 1}
            </button>
          ))}
        </nav>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <section key={question.id} className="animate-rise-in rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-8" aria-labelledby="question-text">
        <p className="inline-flex items-center gap-2 rounded-full bg-alert-50 px-3 py-1 text-xs font-extrabold text-alert-800">
          Question {index + 1} of {total}
          <span aria-hidden="true">•</span>
          {question.marks} {question.marks === 1 ? 'mark' : 'marks'}
        </p>
        <h1 id="question-text" className="mt-3 text-xl leading-snug font-black whitespace-pre-line text-slate-900 sm:text-2xl">
          {question.text}
        </h1>
        <fieldset className="mt-6 space-y-3" disabled={isSubmitting || !online}>
          <legend className="sr-only">Choose one answer</legend>
          {question.options.map((option, i) => {
            const checked = answers[question.id] === option.id
            return (
              <label
                key={option.id}
                className={`group flex min-h-14 cursor-pointer items-center gap-4 rounded-2xl border-2 p-3.5 transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 has-[:focus-visible]:ring-offset-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 ${
                  checked ? 'border-brand-500 bg-brand-50 shadow-sm' : 'border-slate-200 bg-white hover:border-brand-200 hover:bg-slate-50'
                }`}
              >
                <input type="radio" name={`q-${question.id}`} value={option.id} checked={checked} onChange={() => choose(option.id)} className="sr-only" />
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-black transition-colors ${
                    checked ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 group-hover:bg-brand-100 group-hover:text-brand-800'
                  }`}
                  aria-hidden="true"
                >
                  {checked ? <Icon name="check" className="size-5" strokeWidth={3} /> : OPTION_LETTERS[i]}
                </span>
                <span className={`flex-1 text-[1.02rem] ${checked ? 'font-extrabold text-slate-900' : 'font-semibold text-slate-800'}`}>
                  <span className="sr-only">{OPTION_LETTERS[i]}. </span>
                  {option.text}
                </span>
              </label>
            )
          })}
        </fieldset>
        <p className="mt-3 flex h-5 items-center gap-1.5 text-xs font-bold text-slate-500" aria-live="polite">
          {saveState === 'saving' && 'Saving…'}
          {saveState === 'saved' && (
            <>
              <Icon name="checkCircle" className="size-4 text-emerald-600" /> Answer saved
            </>
          )}
        </p>
      </section>

      <RequiresConnection />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" icon="arrowLeft" onClick={() => setIndex((i) => i - 1)} disabled={index === 0}>
          Previous
        </Button>
        <div className="flex flex-wrap gap-3">
          {index < total - 1 && (
            <Button variant="secondary" iconRight="arrowRight" onClick={() => setIndex((i) => i + 1)}>
              Next
            </Button>
          )}
          <Button
            icon="flag"
            onClick={() => setConfirming(true)}
            isLoading={isSubmitting}
            loadingText="Submitting…"
            disabled={!online}
          >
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
      <div className="flex flex-wrap gap-2">
        {quiz && (
          <ButtonLink to={`/quizzes/${quiz.id}`} variant="ghost" size="sm" icon="arrowLeft">
            {quiz.title}
          </ButtonLink>
        )}
        <ButtonLink to="/quiz-attempts" variant="ghost" size="sm" icon="history">
          My results
        </ButtonLink>
      </div>
      <AttemptResult attempt={attempt} quizTitle={quiz?.title} />
    </div>
  )
}
