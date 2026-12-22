import { useCallback, useState } from 'react'
import { LanguageSelect } from '../i18n/LanguageSelect'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { Spinner } from '../components/ui/Spinner'
import { TextField } from '../components/ui/TextField'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { formatMinutes } from '../features/learning/constants'
import { quizzesApi } from '../features/quizzes/api/quizzesApi'
import { PassBadge } from '../features/quizzes/components/QuizBadges'
import { useApiData } from '../hooks/useApiData'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

function QuizCard({ quiz }) {
  const attempts = quiz.myAttempts
  return (
    <article className="relative flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <p className="text-xs font-medium text-slate-500">{quiz.moduleTitle ?? 'Learning module'} · {quiz.scope === 'global' ? 'Global' : 'My institution'}</p>
      <h3 className="mt-1 text-lg font-semibold text-slate-900">
        <Link to={`/quizzes/${quiz.id}`} className="after:absolute after:inset-0 hover:text-brand-700">
          {quiz.title}
        </Link>
      </h3>
      <p className="mt-2 text-sm text-slate-600">
        {quiz.questionCount} questions · {quiz.totalMarks} marks · pass at {quiz.passingScore}%
        {quiz.timeLimitMinutes ? ` · ${formatMinutes(quiz.timeLimitMinutes)}` : ''}
      </p>
      {attempts && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-600">
          {attempts.inProgressAttemptId ? (
            <span className="font-semibold text-brand-700">In progress</span>
          ) : (
            <span>
              {attempts.remaining} of {quiz.maxAttempts} attempts left
            </span>
          )}
          {attempts.bestPercentage != null && (
            <>
              <span aria-hidden="true">·</span>
              <span>Best {attempts.bestPercentage}%</span>
              <PassBadge passed={attempts.bestPercentage >= quiz.passingScore} />
            </>
          )}
        </div>
      )}
    </article>
  )
}

export function QuizzesPage() {
  useDocumentTitle('Quizzes')
  const { user } = useAuth()
  const isLearner = user.role === ROLES.STUDENT || user.role === ROLES.TEACHER
  const [search, setSearch] = useState('')
  const [language, setLanguage] = useState('')
  const [page, setPage] = useState(1)
  const debounced = useDebouncedValue(search.trim())
  const load = useCallback(
    (signal) => quizzesApi.list({ search: debounced, status: 'published', page, limit: 12, ...(language && { language }) }, signal),
    [debounced, page, language],
  )
  const { data, error, isLoading } = useApiData(load)
  const quizzes = data?.quizzes ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-alert-600 uppercase">Learn. Prepare. Respond.</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Quizzes</h1>
          <p className="mt-2 text-slate-600">Check what you've learned. Every answer comes with an explanation.</p>
        </div>
        {isLearner && (
          <Link to="/quiz-attempts" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
            My results →
          </Link>
        )}
      </div>
      <div className="flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <TextField
            label="Search quizzes"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <LanguageSelect
          allowAll
          className="sm:w-44"
          value={language}
          onChange={(e) => {
            setLanguage(e.target.value)
            setPage(1)
          }}
        />
      </div>
      {error && <Alert variant="error">{error.message}</Alert>}
      {!data && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label="Loading quizzes">
          <Spinner className="size-6" />
        </div>
      ) : quizzes.length === 0 && !error ? (
        <EmptyState
          title={debounced ? 'No quizzes match your search' : 'No quizzes yet'}
          message={debounced ? 'Try another word.' : 'Quizzes appear here once they are published.'}
        />
      ) : (
        <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${isLoading ? 'opacity-60' : ''}`}>
          {quizzes.map((quiz) => (
            <QuizCard key={quiz.id} quiz={quiz} />
          ))}
        </div>
      )}
      <Pagination pagination={data?.pagination} onPageChange={setPage} itemLabel="quizzes" />
    </div>
  )
}
