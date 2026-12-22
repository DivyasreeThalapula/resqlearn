import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { Spinner } from '../components/ui/Spinner'
import { StatCard } from '../components/ui/StatCard'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { simulationsApi } from '../features/simulations/api/simulationsApi'
import { OutcomeBadge, RunStatusBadge } from '../features/simulations/components/SimulationBadges'
import { formatDateTime } from '../features/simulations/constants'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const DISTRIBUTION_SEGMENTS = [
  { key: 'safe', label: 'Safe', barClass: 'bg-emerald-500', dotClass: 'bg-emerald-500' },
  { key: 'partial', label: 'Partially safe', barClass: 'bg-alert-500', dotClass: 'bg-alert-500' },
  { key: 'unsafe', label: 'Unsafe', barClass: 'bg-red-500', dotClass: 'bg-red-500' },
  { key: 'inProgress', label: 'In progress', barClass: 'bg-brand-500', dotClass: 'bg-brand-500' },
]

/** Admin results & analytics dashboard for one simulation. */
export function SimulationResultsPage() {
  const { simulationId } = useParams()
  const { user } = useAuth()
  const [page, setPage] = useState(1)

  const loadSimulation = useCallback((signal) => simulationsApi.get(simulationId, signal), [simulationId])
  const loadResults = useCallback(
    (signal) => simulationsApi.results(simulationId, { page, limit: 25 }, signal),
    [simulationId, page],
  )
  const { data: simulation } = useApiData(loadSimulation)
  const { data, error, isLoading } = useApiData(loadResults)

  const runs = data?.runs ?? []
  const counts = data?.analytics?.outcomeCounts ?? { total: 0, safe: 0, partial: 0, unsafe: 0, inProgress: 0 }
  const unsafeChoices = data?.analytics?.commonUnsafeChoices ?? []

  useDocumentTitle(simulation ? `Results: ${simulation.title}` : 'Simulation results')

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={simulation?.canManage ? `/manage/simulations/${simulationId}` : '/manage/simulations'}
          className="text-sm font-semibold text-brand-600 hover:text-brand-700"
        >
          ← {simulation?.title ?? 'Simulations'}
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">Results & analytics</h1>
        <p className="mt-1 text-sm text-slate-600">
          {user.role === ROLES.SUPER_ADMIN
            ? 'All learners’ runs and outcome analytics.'
            : 'Runs and outcome analytics for learners in your institution.'}
        </p>
      </div>

      {error && <Alert variant="error">{error.message}</Alert>}

      {!data && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label="Loading results">
          <Spinner className="size-6" />
        </div>
      ) : (
        <>
          <section aria-labelledby="outcome-summary-heading" className="space-y-4">
            <h2 id="outcome-summary-heading" className="sr-only">
              Outcome summary
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              <StatCard label="Total runs" value={counts.total} />
              <StatCard label="Safe outcomes" value={counts.safe} />
              <StatCard label="Partial outcomes" value={counts.partial} />
              <StatCard label="Unsafe outcomes" value={counts.unsafe} />
              <StatCard label="In progress" value={counts.inProgress} />
            </div>

            {counts.total > 0 && (
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <p className="text-sm font-semibold text-slate-900">Outcome distribution</p>
                <div
                  className="mt-3 flex h-3 overflow-hidden rounded-full bg-slate-100"
                  role="img"
                  aria-label={`Outcome distribution: ${counts.safe} safe, ${counts.partial} partially safe, ${counts.unsafe} unsafe, ${counts.inProgress} in progress`}
                >
                  {DISTRIBUTION_SEGMENTS.map(({ key, barClass }) => {
                    const pct = (counts[key] / counts.total) * 100
                    if (pct <= 0) return null
                    return <div key={key} className={barClass} style={{ width: `${pct}%` }} />
                  })}
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
                  {DISTRIBUTION_SEGMENTS.map(({ key, label, dotClass }) => {
                    const pct = Math.round((counts[key] / counts.total) * 100)
                    return (
                      <span key={key} className="inline-flex items-center gap-1.5">
                        <span className={`size-2.5 rounded-full ${dotClass}`} aria-hidden="true" />
                        {label}: {counts[key]} ({pct}%)
                      </span>
                    )
                  })}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="unsafe-choices-heading">
            <h2 id="unsafe-choices-heading" className="text-lg font-extrabold text-slate-900">
              Most common unsafe choices by scene
            </h2>
            {unsafeChoices.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">
                No unsafe choices have been recorded across accessible runs yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {unsafeChoices.map((item) => (
                  <li key={item.sceneKey} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900">
                        {item.sceneTitle} <span className="text-xs text-slate-500">({item.sceneKey})</span>
                      </p>
                      <p className="mt-0.5 text-sm text-red-700">Most common unsafe choice: “{item.choiceText}”</p>
                    </div>
                    <span className="rounded-md bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-600/20 ring-inset">
                      {item.count} {item.count === 1 ? 'selection' : 'selections'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {runs.length === 0 && !error ? (
            <EmptyState title="No runs yet" message="Runs appear here once learners start this simulation." />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50/80 text-left text-xs font-extrabold tracking-wide text-slate-600 uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">Learner</th>
                    <th scope="col" className="px-4 py-3">Run</th>
                    <th scope="col" className="px-4 py-3">Outcome / Score</th>
                    <th scope="col" className="hidden px-4 py-3 md:table-cell">Date</th>
                    <th scope="col" className="px-4 py-3">
                      <span className="sr-only">Details</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {runs.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <span className="block font-medium text-slate-900">{r.learner?.name ?? 'Unknown learner'}</span>
                        <span className="block text-xs break-all text-slate-500">{r.learner?.email}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">#{r.runNumber}</td>
                      <td className="px-4 py-3">
                        {r.status === 'in_progress' ? (
                          <RunStatusBadge status="in_progress" />
                        ) : (
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900">
                              {r.pointsEarned}/{r.maxPoints} pts
                            </span>
                            <OutcomeBadge outcome={r.outcome} />
                          </span>
                        )}
                      </td>
                      <td className="hidden px-4 py-3 text-slate-600 md:table-cell">
                        {formatDateTime(r.completedAt ?? r.startedAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/simulation-runs/${r.id}`}
                          className="text-sm font-semibold text-brand-600 hover:text-brand-700"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination pagination={data?.pagination} onPageChange={setPage} itemLabel="runs" />
        </>
      )}
    </div>
  )
}
