import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { Select } from '../components/ui/Select'
import { Spinner } from '../components/ui/Spinner'
import { TextField } from '../components/ui/TextField'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { ModuleStatusBadge } from '../features/learning/components/LearningBadges'
import { quizzesApi } from '../features/quizzes/api/quizzesApi'
import { useApiData } from '../hooks/useApiData'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const newLink = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700'

export function ManageQuizzesPage() {
  useDocumentTitle('Manage quizzes')
  const { user } = useAuth()
  const isSuper = user.role === ROLES.SUPER_ADMIN
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [scope, setScope] = useState('')
  const [page, setPage] = useState(1)
  const debounced = useDebouncedValue(search.trim())
  const load = useCallback((signal) => quizzesApi.list({ search: debounced, status, scope, page, limit: 15 }, signal), [debounced, status, scope, page])
  const { data, error, isLoading } = useApiData(load)
  const quizzes = data?.quizzes ?? []
  const reset = (setter) => (e) => {
    setter(e.target.value)
    setPage(1)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">{isSuper ? 'Super admin' : 'Institution admin'}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Quizzes</h1>
          <p className="mt-1 text-sm text-slate-600">A quiz belongs to a learning module and reaches the same learners as that module.</p>
        </div>
        <Link to="/manage/quizzes/new" className={newLink}>New quiz</Link>
      </div>
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="flex-1"><TextField label="Search quizzes" type="search" value={search} onChange={reset(setSearch)} /></div>
        <Select label="Status" className="md:w-36" value={status} onChange={reset(setStatus)} options={[{ value: 'all', label: 'All' }, { value: 'draft', label: 'Draft' }, { value: 'in_review', label: 'In review' }, { value: 'published', label: 'Published' }]} />
        <Select label="Audience" className="md:w-40" value={scope} onChange={reset(setScope)} options={[{ value: '', label: 'All' }, { value: 'global', label: 'Global' }, { value: 'institution', label: isSuper ? 'Institutions' : 'My institution' }]} />
      </div>
      {error && <Alert variant="error">{error.message}</Alert>}
      {!data && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label="Loading quizzes"><Spinner className="size-6" /></div>
      ) : quizzes.length === 0 && !error ? (
        <EmptyState title="No quizzes found" message="Create a quiz for one of your learning modules." action={<Link to="/manage/quizzes/new" className={newLink}>Create quiz</Link>} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-extrabold tracking-wide text-slate-600 uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Quiz</th>
                <th scope="col" className="hidden px-4 py-3 md:table-cell">Module</th>
                <th scope="col" className="hidden px-4 py-3 sm:table-cell">Questions</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Results</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {quizzes.map((quiz) => (
                <tr key={quiz.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link to={quiz.canManage ? `/manage/quizzes/${quiz.id}` : `/quizzes/${quiz.id}`} className="font-semibold text-brand-700 hover:underline">{quiz.title}</Link>
                    {!quiz.canManage && <span className="ml-2 text-xs text-slate-500">(view only)</span>}
                    <span className="block text-xs text-slate-500">{quiz.scope === 'global' ? 'Global' : 'Institution'}</span>
                  </td>
                  <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{quiz.moduleTitle}</td>
                  <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">{quiz.questionCount}</td>
                  <td className="px-4 py-3"><ModuleStatusBadge status={quiz.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <Link to={`/manage/quizzes/${quiz.id}/results`} className="text-sm font-semibold text-brand-600 hover:text-brand-700">Results</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination pagination={data?.pagination} onPageChange={setPage} itemLabel="quizzes" />
    </div>
  )
}
