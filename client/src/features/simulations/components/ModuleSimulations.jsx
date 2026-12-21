import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useApiData } from '../../../hooks/useApiData'
import { simulationsApi } from '../api/simulationsApi'
import { RunStatusBadge } from './SimulationBadges'

/** The simulations of one learning module, shown on the module page. Nothing is shown if there are none. */
export function ModuleSimulations({ moduleId, publishedOnly = true, title = 'Practice scenarios' }) {
  const load = useCallback(
    (signal) => simulationsApi.list({ module: moduleId, status: publishedOnly ? 'published' : 'all', limit: 50 }, signal),
    [moduleId, publishedOnly],
  )
  const { data } = useApiData(load)
  const simulations = data?.simulations ?? []
  if (simulations.length === 0) return null

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="module-simulations">
      <h2 id="module-simulations" className="text-lg font-semibold text-slate-900">
        {title}
      </h2>
      <ul className="mt-4 divide-y divide-slate-100">
        {simulations.map((simulation) => (
          <li key={simulation.id}>
            <Link
              to={`/simulations/${simulation.id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-slate-50"
            >
              <span>
                <span className="block font-medium text-slate-900">🧭 {simulation.title}</span>
                <span className="block text-xs text-slate-500">
                  {simulation.sceneCount} scenes · up to {simulation.maxRuns} {simulation.maxRuns === 1 ? 'run' : 'runs'}
                </span>
              </span>
              {simulation.myRuns?.inProgressRunId ? (
                <RunStatusBadge status="in_progress" />
              ) : (
                simulation.myRuns && (
                  <span className="text-sm text-slate-600">
                    {simulation.myRuns.remaining} of {simulation.maxRuns} left
                  </span>
                )
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
