import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { Spinner } from '../components/ui/Spinner'
import { quizzesApi } from '../features/quizzes/api/quizzesApi'
import { formatDateTime } from '../features/quizzes/constants'
import { AttemptStatusBadge, PassBadge } from '../features/quizzes/components/QuizBadges'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** The logged-in learner's own quiz attempts. */
export function QuizHistoryPage() {
  useDocumentTitle('My quiz results')
  const [page, setPage] = useState(1)
  const load = useCallback((signal) => quizzesApi.myAttempts({ page, limit: 20 }, signal), [page])
  const { data, error, isLoading } = useApiData(load)
  const attempts = data?.attempts ?? []

  return (
    <div className="space-y-6">
      <div>
        <Link to="/quizzes" className="text-sm font-semibold text-brand-600 hover:text-brand-700">← Quizzes</Link>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">My quiz results</h1>
      </div>
      {error && <Alert variant="error">{error.message}</Alert>}
      {!data && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label="Loading results"><Spinner className="size-6" /></div>
      ) : attempts.length === 0 && !error ? (
        <EmptyState title="No attempts yet" message="Your quiz results will appear here." action={<Link to="/quizzes" className="font-semibold text-brand-600">Browse quizzes</Link>} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-extrabold tracking-wide text-slate-600 uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Quiz</th>
                <th scope="col" className="px-4 py-3">Attempt</th>
                <th scope="col" className="px-4 py-3">Score</th>
                <th scope="col" className="hidden px-4 py-3 sm:table-cell">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {attempts.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link to={`/quiz-attempts/${a.id}`} className="font-semibold text-brand-700 hover:underline">{a.quizTitle ?? 'Quiz'}</Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">#{a.attemptNumber}</td>
                  <td className="px-4 py-3">
                    {a.status === 'in_progress' ? <AttemptStatusBadge status="in_progress" /> : (
                      <span className="flex items-center gap-2"><span className="font-semibold">{a.percentage}%</span><PassBadge passed={a.passed} /></span>
                    )}
                  </td>
                  <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">{formatDateTime(a.submittedAt ?? a.startedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination pagination={data?.pagination} onPageChange={setPage} itemLabel="attempts" />
    </div>
  )
}
