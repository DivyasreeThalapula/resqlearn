import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useApiData } from '../../../hooks/useApiData'
import { simulationsApi } from '../api/simulationsApi'
import { RunStatusBadge } from './SimulationBadges'
import { Card, CardHeader, IconTile } from '../../../components/ui/Card'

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
    <Card as="section" aria-labelledby="module-simulations">
      <CardHeader id="module-simulations" title={title} icon="compass" iconTone="sky" description="Make decisions in a realistic emergency and see what happens." />
      <ul className="mt-4 space-y-2">
        {simulations.map((simulation) => (
          <li key={simulation.id}>
            <Link
              to={`/simulations/${simulation.id}`}
              className="group flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 p-3 transition-colors hover:border-sky-200 hover:bg-sky-50/50"
            >
              <IconTile name="compass" tone="sky" />
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold text-slate-900 group-hover:text-sky-700">{simulation.title}</span>
                <span className="block text-xs font-semibold text-slate-500">
                  {simulation.sceneCount} scenes · up to {simulation.maxRuns} {simulation.maxRuns === 1 ? 'run' : 'runs'}
                </span>
              </span>
              {simulation.myRuns?.inProgressRunId ? (
                <RunStatusBadge status="in_progress" />
              ) : (
                simulation.myRuns && (
                  <span className="text-sm font-bold text-slate-700">
                    {simulation.myRuns.remaining} of {simulation.maxRuns} left
                  </span>
                )
              )}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
