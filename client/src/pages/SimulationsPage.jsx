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
import { simulationsApi } from '../features/simulations/api/simulationsApi'
import { RunStatusBadge } from '../features/simulations/components/SimulationBadges'
import { useApiData } from '../hooks/useApiData'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

function SimulationCard({ simulation }) {
  const runs = simulation.myRuns
  return (
    <article className="relative flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <p className="text-xs font-medium text-slate-500">
        {simulation.moduleTitle ?? 'Learning module'} · {simulation.scope === 'global' ? 'Global' : 'My institution'}
      </p>
      <h3 className="mt-1 text-lg font-semibold text-slate-900">
        <Link to={`/simulations/${simulation.id}`} className="after:absolute after:inset-0 hover:text-brand-700">
          {simulation.title}
        </Link>
      </h3>
      {simulation.description && (
        <p className="mt-2 line-clamp-2 text-sm text-slate-600">{simulation.description}</p>
      )}
      <p className="mt-2 text-sm text-slate-600">
        {simulation.sceneCount} scenes · {simulation.maxRuns} {simulation.maxRuns === 1 ? 'run' : 'runs'} allowed
      </p>
      {runs && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-600">
          {runs.inProgressRunId ? (
            <RunStatusBadge status="in_progress" />
          ) : (
            <span>
              {runs.remaining} of {simulation.maxRuns} {simulation.maxRuns === 1 ? 'run' : 'runs'} left
            </span>
          )}
        </div>
      )}
    </article>
  )
}

export function SimulationsPage() {
  useDocumentTitle('Simulations')
  const { user } = useAuth()
  const isLearner = user.role === ROLES.STUDENT || user.role === ROLES.TEACHER
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState('')
  const [page, setPage] = useState(1)
  const debounced = useDebouncedValue(search.trim())

  const load = useCallback(
    (signal) => simulationsApi.list({ search: debounced, scope, status: 'published', page, limit: 12 }, signal),
    [debounced, scope, page],
  )
  const { data, error, isLoading } = useApiData(load)
  const simulations = data?.simulations ?? []

  const scopeOptions = [
    { value: '', label: 'All audiences' },
    { value: 'global', label: 'Global' },
    ...(user.institution ? [{ value: 'institution', label: 'My institution' }] : []),
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-alert-600 uppercase">Learn. Prepare. Respond.</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Simulations</h1>
          <p className="mt-2 text-slate-600">Practice emergency decision-making in branching scenarios.</p>
        </div>
        {isLearner && (
          <Link to="/simulation-runs" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
            My simulation runs →
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 sm:max-w-md">
          <TextField
            label="Search simulations"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        {scopeOptions.length > 2 && (
          <Select
            label="Audience"
            className="sm:w-44"
            value={scope}
            onChange={(e) => {
              setScope(e.target.value)
              setPage(1)
            }}
            options={scopeOptions}
          />
        )}
      </div>

      {error && <Alert variant="error">{error.message}</Alert>}
      {!data && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label="Loading simulations">
          <Spinner className="size-6" />
        </div>
      ) : simulations.length === 0 && !error ? (
        <EmptyState
          title={debounced || scope ? 'No simulations match your filters' : 'No simulations yet'}
          message={debounced || scope ? 'Try a different search term or audience filter.' : 'Simulations appear here once they are published.'}
        />
      ) : (
        <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${isLoading ? 'opacity-60' : ''}`}>
          {simulations.map((simulation) => (
            <SimulationCard key={simulation.id} simulation={simulation} />
          ))}
        </div>
      )}
      <Pagination pagination={data?.pagination} onPageChange={setPage} itemLabel="simulations" />
    </div>
  )
}
