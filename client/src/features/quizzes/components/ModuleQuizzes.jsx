import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useApiData } from '../../../hooks/useApiData'
import { formatMinutes } from '../../learning/constants'
import { quizzesApi } from '../api/quizzesApi'
import { PassBadge } from './QuizBadges'
import { Card, CardHeader, IconTile } from '../../../components/ui/Card'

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
    <Card as="section" aria-labelledby="module-quizzes">
      <CardHeader id="module-quizzes" title={title} icon="quiz" description="Check what you've learned. You can retry to improve." />
      <ul className="mt-4 space-y-2">
        {quizzes.map((quiz) => (
          <li key={quiz.id}>
            <Link
              to={`/quizzes/${quiz.id}`}
              className="group flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 p-3 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
            >
              <IconTile name="quiz" />
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold text-slate-900 group-hover:text-brand-700">{quiz.title}</span>
                <span className="block text-xs font-semibold text-slate-500">
                  {quiz.questionCount} questions · pass at {quiz.passingScore}%
                  {quiz.timeLimitMinutes ? ` · ${formatMinutes(quiz.timeLimitMinutes)}` : ''}
                </span>
              </span>
              {quiz.myAttempts?.bestPercentage != null && (
                <span className="flex items-center gap-2 text-sm font-bold text-slate-700">
                  Best {quiz.myAttempts.bestPercentage}% <PassBadge passed={quiz.myAttempts.bestPercentage >= quiz.passingScore} />
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
