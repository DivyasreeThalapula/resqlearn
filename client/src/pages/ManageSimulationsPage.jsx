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
import { simulationsApi } from '../features/simulations/api/simulationsApi'
import { useApiData } from '../hooks/useApiData'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const newLink =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700'

export function ManageSimulationsPage() {
  useDocumentTitle('Manage simulations')
  const { user } = useAuth()
  const isSuper = user.role === ROLES.SUPER_ADMIN
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [scope, setScope] = useState('')
  const [page, setPage] = useState(1)
  const debounced = useDebouncedValue(search.trim())

  const load = useCallback(
    (signal) => simulationsApi.list({ search: debounced, status, scope, page, limit: 15 }, signal),
    [debounced, status, scope, page],
  )
  const { data, error, isLoading } = useApiData(load)
  const simulations = data?.simulations ?? []

  const reset = (setter) => (e) => {
    setter(e.target.value)
    setPage(1)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">
            {isSuper ? 'Super admin' : 'Institution admin'}
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Simulations</h1>
          <p className="mt-1 text-sm text-slate-600">
            Simulations belong to a learning module and reach the same learners as that module.
          </p>
        </div>
        <Link to="/manage/simulations/new" className={newLink}>
          New simulation
        </Link>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="flex-1">
          <TextField label="Search simulations" type="search" value={search} onChange={reset(setSearch)} />
        </div>
        <Select
          label="Status"
          className="md:w-36"
          value={status}
          onChange={reset(setStatus)}
          options={[
            { value: 'all', label: 'All' },
            { value: 'draft', label: 'Draft' },
            { value: 'in_review', label: 'In review' },
            { value: 'published', label: 'Published' },
          ]}
        />
        <Select
          label="Audience"
          className="md:w-40"
          value={scope}
          onChange={reset(setScope)}
          options={[
            { value: '', label: 'All' },
            { value: 'global', label: 'Global' },
            { value: 'institution', label: isSuper ? 'Institutions' : 'My institution' },
          ]}
        />
      </div>

      {error && <Alert variant="error">{error.message}</Alert>}
      {!data && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label="Loading simulations">
          <Spinner className="size-6" />
        </div>
      ) : simulations.length === 0 && !error ? (
        <EmptyState
          title="No simulations found"
          message="Create a simulation for one of your learning modules."
          action={
            <Link to="/manage/simulations/new" className={newLink}>
              Create simulation
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-extrabold tracking-wide text-slate-600 uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Simulation</th>
                <th scope="col" className="hidden px-4 py-3 md:table-cell">Module</th>
                <th scope="col" className="hidden px-4 py-3 sm:table-cell">Scenes</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">Results</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {simulations.map((simulation) => (
                <tr key={simulation.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link
                      to={simulation.canManage ? `/manage/simulations/${simulation.id}` : `/simulations/${simulation.id}`}
                      className="font-semibold text-brand-700 hover:underline"
                    >
                      {simulation.title}
                    </Link>
                    {!simulation.canManage && <span className="ml-2 text-xs text-slate-500">(view only)</span>}
                    <span className="block text-xs text-slate-500">
                      {simulation.scope === 'global' ? 'Global' : 'Institution'}
                    </span>
                  </td>
                  <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{simulation.moduleTitle}</td>
                  <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">{simulation.sceneCount}</td>
                  <td className="px-4 py-3">
                    <ModuleStatusBadge status={simulation.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/manage/simulations/${simulation.id}/results`}
                      className="text-sm font-semibold text-brand-600 hover:text-brand-700"
                    >
                      Results
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination pagination={data?.pagination} onPageChange={setPage} itemLabel="simulations" />
    </div>
  )
}
