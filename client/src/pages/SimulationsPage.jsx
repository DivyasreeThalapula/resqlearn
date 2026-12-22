import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { Select } from '../components/ui/Select'
import { SkeletonCards } from '../components/ui/Skeleton'
import { ButtonLink } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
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
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-within:ring-2 focus-within:ring-brand-500">
      <div className="relative flex h-24 items-end overflow-hidden bg-sky-50 px-5 pb-3" aria-hidden="true">
        <span className="absolute -top-10 -right-8 size-32 rounded-full bg-sky-100" />
        <span className="absolute top-4 right-16 size-2 rounded-full bg-alert-300" />
        <svg viewBox="0 0 200 40" className="absolute inset-x-0 bottom-0 h-10 w-full" preserveAspectRatio="none">
          <path d="M0 26c30-12 60-14 100-4s70 10 100-2v20H0z" className="fill-sky-200/80" />
        </svg>
        <span className="relative flex size-12 items-center justify-center rounded-2xl bg-white text-sky-700 shadow-sm">
          <Icon name="compass" className="size-6" />
        </span>
        {runs?.inProgressRunId && (
          <span className="absolute top-3 right-3">
            <RunStatusBadge status="in_progress" />
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-bold text-slate-500">
          {simulation.moduleTitle ?? 'Learning module'} · {simulation.scope === 'global' ? 'Global' : 'My institution'}
        </p>
        <h3 className="mt-1 text-lg leading-snug font-extrabold text-slate-900">
          <Link to={`/simulations/${simulation.id}`} className="after:absolute after:inset-0 group-hover:text-sky-700 focus:outline-none">
            {simulation.title}
          </Link>
        </h3>
        {simulation.description && <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{simulation.description}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-sm">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
            <Icon name="layers" className="size-4 text-slate-400" />
            {simulation.sceneCount} scenes
          </span>
          {runs && !runs.inProgressRunId ? (
            <span className="font-bold text-slate-700">
              {runs.remaining} of {simulation.maxRuns} {simulation.maxRuns === 1 ? 'run' : 'runs'} left
            </span>
          ) : (
            !runs && (
              <span className="font-semibold text-slate-600">
                {simulation.maxRuns} {simulation.maxRuns === 1 ? 'run' : 'runs'} allowed
              </span>
            )
          )}
          <span className="inline-flex items-center gap-1 font-extrabold text-sky-700">
            {runs?.inProgressRunId ? 'Resume' : 'Play'}
            <Icon name="arrowRight" className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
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
      <PageHeader
        eyebrow="Learn. Prepare. Respond."
        title="Simulations"
        icon="compass"
        description="Practise emergency decisions in realistic, branching scenarios. Every choice gets feedback."
        actions={
          isLearner && (
            <ButtonLink to="/simulation-runs" variant="secondary" icon="history">
              My simulation runs
            </ButtonLink>
          )
        }
      />

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-end">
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
        <SkeletonCards label="Loading simulations" />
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
