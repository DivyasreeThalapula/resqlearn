import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useApiData } from '../../../hooks/useApiData'
import { formatMinutes } from '../../learning/constants'
import { quizzesApi } from '../api/quizzesApi'
import { PassBadge } from './QuizBadges'

/** The quizzes of one learning module, shown on the module page. Nothing is shown if there are none. */
export function ModuleQuizzes({ moduleId, publishedOnly = true, title = 'Test yourself' }) {
  const load = useCallback(
    (signal) => quizzesApi.list({ module: moduleId, status: publishedOnly ? 'published' : 'all', limit: 50 }, signal),
    [moduleId, publishedOnly],
  )
  const { data } = useApiData(load)
  const quizzes = data?.quizzes ?? []
  if (quizzes.length === 0) return null

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="module-quizzes">
      <h2 id="module-quizzes" className="text-lg font-semibold text-slate-900">
        {title}
      </h2>
      <ul className="mt-4 divide-y divide-slate-100">
        {quizzes.map((quiz) => (
          <li key={quiz.id}>
            <Link to={`/quizzes/${quiz.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-slate-50">
              <span>
                <span className="block font-medium text-slate-900">📝 {quiz.title}</span>
                <span className="block text-xs text-slate-500">
                  {quiz.questionCount} questions · pass at {quiz.passingScore}%
                  {quiz.timeLimitMinutes ? ` · ${formatMinutes(quiz.timeLimitMinutes)}` : ''}
                </span>
              </span>
              {quiz.myAttempts?.bestPercentage != null && (
                <span className="flex items-center gap-2 text-sm text-slate-600">
                  Best {quiz.myAttempts.bestPercentage}% <PassBadge passed={quiz.myAttempts.bestPercentage >= quiz.passingScore} />
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
