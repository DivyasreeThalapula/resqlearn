import { useCallback, useState } from 'react'
import { RequiresConnection } from '../features/offline/RequiresConnection'
import { useOffline } from '../features/offline/useOffline'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { simulationsApi } from '../features/simulations/api/simulationsApi'
import { SourceReferencesList } from '../features/review/components/SourceReferencesList'
import { OutcomeBadge, RunStatusBadge } from '../features/simulations/components/SimulationBadges'
import { formatDateTime } from '../features/simulations/constants'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const noRuns = () => Promise.resolve([])

export function SimulationDetailPage() {
  const { online } = useOffline()
  const { simulationId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const isLearner = user.role === ROLES.STUDENT || user.role === ROLES.TEACHER

  const loadSimulation = useCallback((signal) => simulationsApi.get(simulationId, signal), [simulationId])
  const loadRuns = useCallback(
    (signal) => (isLearner ? simulationsApi.myRunsForSimulation(simulationId, signal) : noRuns()),
    [simulationId, isLearner],
  )
  const { data: simulation, error, isLoading } = useApiData(loadSimulation)
  const { data: runs } = useApiData(loadRuns)
  const [startError, setStartError] = useState('')
  const [isStarting, setIsStarting] = useState(false)
  useDocumentTitle(simulation?.title ?? 'Simulation')

  if (!simulation && isLoading) return <FullPageLoader label="Loading simulation…" />
  if (!simulation) {
    return (
      <div className="space-y-4">
        <Alert variant="error">{error?.message ?? 'This simulation is not available.'}</Alert>
        <Link to="/simulations" className="text-sm font-semibold text-brand-600">
          ← All simulations
        </Link>
      </div>
    )
  }

  const mine = simulation.myRuns
  const start = async () => {
    setIsStarting(true)
    setStartError('')
    try {
      const run = await simulationsApi.start(simulation.id)
      navigate(`/simulation-runs/${run.id}`)
    } catch (err) {
      setStartError(err.message)
      setIsStarting(false)
    }
  }

  const facts = [
    ['Scenes', simulation.sceneCount],
    ['Runs allowed', simulation.maxRuns],
    ['Audience', simulation.scope === 'global' ? 'Global' : 'Institution'],
    ...(mine ? [['Runs remaining', `${mine.remaining} of ${simulation.maxRuns}`]] : []),
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/simulations" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
        ← All simulations
      </Link>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-500">
          <Link to={`/learn/${simulation.learningModule}`} className="hover:underline">
            {simulation.moduleTitle ?? 'Learning module'}
          </Link>
          {simulation.status === 'draft' && ' · Draft'}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{simulation.title}</h1>
        {simulation.description && <p className="mt-3 whitespace-pre-line text-slate-700">{simulation.description}</p>}

        <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-50 p-3">
              <dt className="text-xs font-medium text-slate-500">{label}</dt>
              <dd className="mt-1 text-lg font-semibold text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>

        {isLearner && (
          <div className="mt-6 space-y-3">
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
              <li>You will make one decision at a time and see immediate feedback after each choice.</li>
              <li>Your progress is saved after every step, so you can resume an unfinished run anytime.</li>
              <li>At the end of the scenario, you will receive a safety outcome, score, and full debrief.</li>
            </ul>
            {startError && <Alert variant="error">{startError}</Alert>}
            <RequiresConnection />
            <div className="flex flex-wrap items-center gap-3">
              {mine?.inProgressRunId ? (
                <Link
                  to={`/simulation-runs/${mine.inProgressRunId}`}
                  className="inline-flex items-center rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
                >
                  Continue run
                </Link>
              ) : mine?.remaining > 0 ? (
                <Button onClick={start} isLoading={isStarting} loadingText="Starting…" disabled={!online}>
                  {mine.used > 0 ? 'Start new run' : 'Start simulation'}
                </Button>
              ) : (
                <p className="text-sm font-medium text-slate-600">
                  You have used all {simulation.maxRuns} {simulation.maxRuns === 1 ? 'run' : 'runs'} for this simulation.
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {isLearner && runs?.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="previous-runs-heading">
          <h2 id="previous-runs-heading" className="text-lg font-semibold text-slate-900">
            Your previous runs
          </h2>
          <ul className="mt-4 divide-y divide-slate-100">
            {runs.map((run) => (
              <li key={run.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">Run #{run.runNumber}</p>
                  <p className="text-xs text-slate-500">
                    {run.stepCount} {run.stepCount === 1 ? 'step' : 'steps'} · {formatDateTime(run.completedAt ?? run.startedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {run.status === 'in_progress' ? (
                    <RunStatusBadge status="in_progress" />
                  ) : (
                    <>
                      <span className="text-sm font-semibold text-slate-700">
                        {run.pointsEarned}/{run.maxPoints} pts
                      </span>
                      <OutcomeBadge outcome={run.outcome} />
                    </>
                  )}
                  <Link
                    to={`/simulation-runs/${run.id}`}
                    className="text-sm font-semibold text-brand-600 hover:text-brand-700"
                  >
                    {run.status === 'in_progress' ? 'Resume →' : 'View debrief →'}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SourceReferencesList references={simulation.sourceReferences} />
    </div>
  )
}
