import { Icon } from '../../../components/ui/Icon'
import { Illustration } from '../../../components/ui/Illustration'
import { ProgressRing } from '../../learning/components/ProgressBar'
import { OPTION_LETTERS, formatDateTime } from '../constants'
import { PassBadge } from './QuizBadges'

/** A finished attempt: score, pass/fail, and every question with the given and correct answers. */
export function AttemptResult({ attempt, quizTitle }) {
  const passed = attempt.passed
  const correctCount = attempt.questions.filter((q) => q.isCorrect).length
  return (
    <div className="space-y-6">
      <section
        className={`animate-rise-in relative overflow-hidden rounded-3xl p-6 ring-1 sm:p-8 ${
          passed ? 'bg-emerald-50 ring-emerald-200' : 'bg-alert-50 ring-alert-200'
        }`}
      >
        <div className="relative grid items-center gap-6 sm:grid-cols-[auto_1fr_auto]">
          <div className="rounded-full bg-white p-2 shadow-sm">
            <ProgressRing value={attempt.percentage} size={104} stroke={10} label="Your score" tone={passed ? 'brand' : 'amber'} />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-600">
              {quizTitle ? `${quizTitle} · ` : ''}Attempt {attempt.attemptNumber} · submitted {formatDateTime(attempt.submittedAt)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">
                {passed ? 'Well done, you passed!' : passed === false ? 'Good try! Keep practising.' : 'Quiz complete'}
              </h1>
              <PassBadge passed={passed} />
            </div>
            <p className="mt-2 text-slate-700">
              You scored <strong>{attempt.percentage}%</strong>: <strong>{attempt.scoreObtained}</strong> of <strong>{attempt.totalMarks}</strong> marks. The passing score is {attempt.passingScore}%.
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-600">
              {correctCount} of {attempt.questions.length} questions correct. Read the explanations below to learn from each answer.
            </p>
            {attempt.status === 'expired' && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white/80 px-3 py-2 text-sm font-semibold text-alert-800">
                <Icon name="clock" className="size-4" />
                The time limit ran out, so the answers you had saved were marked.
              </p>
            )}
          </div>
          <Illustration name={passed ? 'celebrate' : 'compass'} className="hidden h-32 w-44 lg:block" />
        </div>
      </section>

      <h2 className="text-xl font-extrabold text-slate-900">Review your answers</h2>
      <ol className="space-y-4">
        {attempt.questions.map((question, index) => (
          <li key={question.id} className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                    question.isCorrect ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }`}
                >
                  <Icon name={question.isCorrect ? 'check' : 'x'} className="size-5" strokeWidth={3} />
                  <span className="sr-only">{question.isCorrect ? 'Correct' : 'Incorrect'}</span>
                </span>
                <p className="pt-1 font-extrabold whitespace-pre-line text-slate-900">
                  <span className="text-slate-500">{index + 1}.</span> {question.text}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${
                  question.isCorrect ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                }`}
              >
                {question.marksAwarded}/{question.marks} {question.marks === 1 ? 'mark' : 'marks'}
              </span>
            </div>
            <ul className="mt-4 space-y-2 sm:pl-12">
              {question.options.map((option, i) => {
                const isCorrect = option.id === question.correctOptionId
                const isChosen = option.id === question.selectedOptionId
                const style = isCorrect
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : isChosen
                    ? 'border-red-300 bg-red-50 text-red-900'
                    : 'border-slate-200 text-slate-700'
                return (
                  <li key={option.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${style}`}>
                    <span className="font-semibold">
                      <span className="font-black">{OPTION_LETTERS[i]}.</span> {option.text}
                    </span>
                    <span className="text-xs font-extrabold">
                      {isCorrect && 'Correct answer'}
                      {isCorrect && isChosen && ' · '}
                      {isChosen && 'Your answer'}
                    </span>
                  </li>
                )
              })}
            </ul>
            {!question.selectedOptionId && <p className="mt-2 text-sm text-slate-500 sm:pl-12">You didn't answer this question.</p>}
            <div className="mt-4 flex gap-3 rounded-2xl bg-sky-50 p-4 text-sm text-slate-800 sm:ml-12">
              <Icon name="lightbulb" className="size-5 text-sky-600" />
              <p className="whitespace-pre-line">
                <span className="font-extrabold">Why: </span>
                {question.explanation}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
