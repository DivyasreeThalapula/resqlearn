import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { Spinner } from '../components/ui/Spinner'
import { simulationsApi } from '../features/simulations/api/simulationsApi'
import { OutcomeBadge, RunStatusBadge } from '../features/simulations/components/SimulationBadges'
import { formatDateTime } from '../features/simulations/constants'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** The logged-in learner's own simulation runs. */
export function SimulationHistoryPage() {
  useDocumentTitle('My simulation runs')
  const [page, setPage] = useState(1)
  const load = useCallback((signal) => simulationsApi.myRuns({ page, limit: 20 }, signal), [page])
  const { data, error, isLoading } = useApiData(load)
  const runs = data?.runs ?? []

  return (
    <div className="space-y-6">
      <div>
        <Link to="/simulations" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
          ← Simulations
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">My simulation runs</h1>
      </div>

      {error && <Alert variant="error">{error.message}</Alert>}
      {!data && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label="Loading simulation runs">
          <Spinner className="size-6" />
        </div>
      ) : runs.length === 0 && !error ? (
        <EmptyState
          title="No simulation runs yet"
          message="Your completed and in-progress simulation runs will appear here."
          action={
            <Link to="/simulations" className="font-semibold text-brand-600">
              Browse simulations
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-extrabold tracking-wide text-slate-600 uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Simulation</th>
                <th scope="col" className="px-4 py-3">Run</th>
                <th scope="col" className="px-4 py-3">Outcome / Score</th>
                <th scope="col" className="hidden px-4 py-3 sm:table-cell">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {runs.map((run) => (
                <tr key={run.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link to={`/simulation-runs/${run.id}`} className="font-semibold text-brand-700 hover:underline">
                      {run.simulationTitle ?? 'Simulation'}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">#{run.runNumber}</td>
                  <td className="px-4 py-3">
                    {run.status === 'in_progress' ? (
                      <RunStatusBadge status="in_progress" />
                    ) : (
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {run.pointsEarned}/{run.maxPoints} pts
                        </span>
                        <OutcomeBadge outcome={run.outcome} />
                      </span>
                    )}
                  </td>
                  <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                    {formatDateTime(run.completedAt ?? run.startedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination pagination={data?.pagination} onPageChange={setPage} itemLabel="runs" />
    </div>
  )
}
