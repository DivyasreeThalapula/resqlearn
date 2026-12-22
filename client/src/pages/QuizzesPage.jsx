import { useCallback, useState } from 'react'
import { LanguageSelect } from '../i18n/LanguageSelect'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { SkeletonCards } from '../components/ui/Skeleton'
import { Badge } from '../components/ui/Badge'
import { ButtonLink } from '../components/ui/Button'
import { IconTile } from '../components/ui/Card'
import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
import { TextField } from '../components/ui/TextField'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { formatMinutes } from '../features/learning/constants'
import { quizzesApi } from '../features/quizzes/api/quizzesApi'
import { PassBadge } from '../features/quizzes/components/QuizBadges'
import { useApiData } from '../hooks/useApiData'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

function QuizStat({ icon, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700">
      <Icon name={icon} className="size-3.5 text-slate-500" />
      {children}
    </span>
  )
}

function QuizCard({ quiz }) {
  const attempts = quiz.myAttempts
  const passedBest = attempts?.bestPercentage != null && attempts.bestPercentage >= quiz.passingScore
  return (
    <article className="group relative flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-within:ring-2 focus-within:ring-brand-500">
      <div className="flex items-start justify-between gap-3">
        <IconTile name="quiz" />
        {attempts?.inProgressAttemptId ? (
          <Badge tone="blue" dot>In progress</Badge>
        ) : (
          attempts?.bestPercentage != null && <PassBadge passed={passedBest} />
        )}
      </div>
      <p className="mt-4 text-xs font-bold text-slate-500">
        {quiz.moduleTitle ?? 'Learning module'} · {quiz.scope === 'global' ? 'Global' : 'My institution'}
      </p>
      <h3 className="mt-1 text-lg leading-snug font-extrabold text-slate-900">
        <Link to={`/quizzes/${quiz.id}`} className="after:absolute after:inset-0 group-hover:text-brand-700 focus:outline-none">
          {quiz.title}
        </Link>
      </h3>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <QuizStat icon="list">{quiz.questionCount} questions</QuizStat>
        <QuizStat icon="target">Pass {quiz.passingScore}%</QuizStat>
        {quiz.timeLimitMinutes ? <QuizStat icon="clock">{formatMinutes(quiz.timeLimitMinutes)}</QuizStat> : null}
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm">
        <span className="font-semibold text-slate-600">
          {attempts
            ? attempts.bestPercentage != null
              ? `Best ${attempts.bestPercentage}% · ${attempts.remaining ?? '∞'} ${quiz.maxAttempts ? `of ${quiz.maxAttempts} ` : ''}left`
              : quiz.maxAttempts
                ? `${attempts.remaining} of ${quiz.maxAttempts} attempts left`
                : 'Unlimited attempts'
            : `${quiz.totalMarks} marks`}
        </span>
        <span className="inline-flex items-center gap-1 font-extrabold text-brand-700">
          {attempts?.inProgressAttemptId ? 'Resume' : attempts?.bestPercentage != null ? 'View' : 'Start'}
          <Icon name="arrowRight" className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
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
      <PageHeader
        eyebrow="Learn. Prepare. Respond."
        title="Quizzes"
        icon="quiz"
        description="Check what you've learned. Every answer comes with an explanation."
        actions={
          isLearner && (
            <ButtonLink to="/quiz-attempts" variant="secondary" icon="history">
              My results
            </ButtonLink>
          )
        }
      />
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-end">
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
        <SkeletonCards label="Loading quizzes" />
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
