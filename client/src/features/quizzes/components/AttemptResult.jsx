import { OPTION_LETTERS, formatDateTime } from '../constants'
import { PassBadge } from './QuizBadges'

/** A finished attempt: score, pass/fail, and every question with the given and correct answers. */
export function AttemptResult({ attempt, quizTitle }) {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-500">
          {quizTitle ? `${quizTitle} · ` : ''}Attempt {attempt.attemptNumber} · submitted {formatDateTime(attempt.submittedAt)}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <p className="text-4xl font-bold tracking-tight text-slate-900">{attempt.percentage}%</p>
          <PassBadge passed={attempt.passed} />
        </div>
        <p className="mt-2 text-slate-700">
          You scored <strong>{attempt.scoreObtained}</strong> of <strong>{attempt.totalMarks}</strong> marks. The passing score is {attempt.passingScore}%.
        </p>
        {attempt.status === 'expired' && (
          <p className="mt-2 text-sm text-alert-700">The time limit ran out, so the answers you had saved were marked.</p>
        )}
      </section>

      <ol className="space-y-4">
        {attempt.questions.map((question, index) => (
          <li key={question.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="font-medium whitespace-pre-line text-slate-900">
                <span className="text-slate-500">{index + 1}.</span> {question.text}
              </p>
              <span className={`text-sm font-semibold ${question.isCorrect ? 'text-emerald-700' : 'text-red-700'}`}>
                {question.marksAwarded}/{question.marks} {question.marks === 1 ? 'mark' : 'marks'}
              </span>
            </div>
            <ul className="mt-3 space-y-2">
              {question.options.map((option, i) => {
                const isCorrect = option.id === question.correctOptionId
                const isChosen = option.id === question.selectedOptionId
                const style = isCorrect
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : isChosen
                    ? 'border-red-300 bg-red-50 text-red-900'
                    : 'border-slate-200 text-slate-700'
                return (
                  <li key={option.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${style}`}>
                    <span>
                      <span className="font-semibold">{OPTION_LETTERS[i]}.</span> {option.text}
                    </span>
                    <span className="text-xs font-semibold">
                      {isCorrect && 'Correct answer'}
                      {isCorrect && isChosen && ' · '}
                      {isChosen && 'Your answer'}
                    </span>
                  </li>
                )
              })}
            </ul>
            {!question.selectedOptionId && <p className="mt-2 text-sm text-slate-500">You didn't answer this question.</p>}
            <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm whitespace-pre-line text-slate-700">
              <span className="font-semibold">Why: </span>
              {question.explanation}
            </p>
          </li>
        ))}
      </ol>
    </div>
  )
}
