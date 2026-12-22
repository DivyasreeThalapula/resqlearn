import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { Spinner } from '../components/ui/Spinner'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { quizzesApi } from '../features/quizzes/api/quizzesApi'
import { formatDateTime } from '../features/quizzes/constants'
import { AttemptStatusBadge, PassBadge } from '../features/quizzes/components/QuizBadges'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** Admins: attempts at one quiz that they may see (institution admins: their institution's learners only). */
export function QuizResultsPage() {
  const { quizId } = useParams()
  const { user } = useAuth()
  const [page, setPage] = useState(1)
  const loadQuiz = useCallback((signal) => quizzesApi.get(quizId, signal), [quizId])
  const loadResults = useCallback((signal) => quizzesApi.results(quizId, { page, limit: 25 }, signal), [quizId, page])
  const { data: quiz } = useApiData(loadQuiz)
  const { data, error, isLoading } = useApiData(loadResults)
  const attempts = data?.attempts ?? []
  useDocumentTitle(quiz ? `Results: ${quiz.title}` : 'Quiz results')

  return (
    <div className="space-y-6">
      <div>
        <Link to={quiz?.canManage ? `/manage/quizzes/${quizId}` : '/manage/quizzes'} className="text-sm font-semibold text-brand-600 hover:text-brand-700">← {quiz?.title ?? 'Quiz'}</Link>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">Results</h1>
        <p className="mt-1 text-sm text-slate-600">
          {user.role === ROLES.SUPER_ADMIN ? 'All learners’ attempts.' : 'Attempts by learners in your institution.'} Pass mark: {quiz?.passingScore ?? '–'}%.
        </p>
      </div>
      {error && <Alert variant="error">{error.message}</Alert>}
      {!data && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label="Loading results"><Spinner className="size-6" /></div>
      ) : attempts.length === 0 && !error ? (
        <EmptyState title="No attempts yet" message="Results appear here once learners take this quiz." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-extrabold tracking-wide text-slate-600 uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Learner</th>
                <th scope="col" className="px-4 py-3">Attempt</th>
                <th scope="col" className="px-4 py-3">Score</th>
                <th scope="col" className="hidden px-4 py-3 md:table-cell">Submitted</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {attempts.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <span className="block font-medium text-slate-900">{a.learner?.name ?? 'Unknown learner'}</span>
                    <span className="block text-xs break-all text-slate-500">{a.learner?.email}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">#{a.attemptNumber}</td>
                  <td className="px-4 py-3">
                    {a.status === 'in_progress' ? <AttemptStatusBadge status="in_progress" /> : (
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{a.scoreObtained}/{a.totalMarks} ({a.percentage}%)</span>
                        <PassBadge passed={a.passed} />
                        {a.status === 'expired' && <AttemptStatusBadge status="expired" />}
                      </span>
                    )}
                  </td>
                  <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{formatDateTime(a.submittedAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {a.status !== 'in_progress' && <Link to={`/quiz-attempts/${a.id}`} className="text-sm font-semibold text-brand-600 hover:text-brand-700">View</Link>}
                  </td>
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
