import { useCallback, useState } from 'react'
import { RequiresConnection } from '../features/offline/RequiresConnection'
import { useOffline } from '../features/offline/useOffline'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button, ButtonLink } from '../components/ui/Button'
import { CardHeader } from '../components/ui/Card'
import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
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
    ['Scenes', simulation.sceneCount, 'layers'],
    ['Runs allowed', simulation.maxRuns, 'refresh'],
    ['Audience', simulation.scope === 'global' ? 'Global' : 'Institution', 'globe'],
    ...(mine ? [['Runs remaining', `${mine.remaining} of ${simulation.maxRuns}`, 'flag']] : []),
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader back={{ to: '/simulations', label: 'All simulations' }} title={simulation.title} icon="compass">
        <p className="text-sm font-semibold text-slate-600">
          From{' '}
          <Link to={`/learn/${simulation.learningModule}`} className="font-bold text-brand-700 hover:underline">
            {simulation.moduleTitle ?? 'Learning module'}
          </Link>
          {simulation.status === 'draft' && ' · Draft'}
        </p>
      </PageHeader>

      <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
        <div className="relative h-20 overflow-hidden bg-sky-50" aria-hidden="true">
          <span className="absolute -top-12 right-10 size-36 rounded-full bg-sky-100" />
          <span className="absolute top-6 left-1/3 size-2 rounded-full bg-alert-300" />
          <svg viewBox="0 0 200 40" className="absolute inset-x-0 bottom-0 h-12 w-full" preserveAspectRatio="none">
            <path d="M0 24c30-12 60-14 100-4s70 10 100-2v22H0z" className="fill-sky-200/80" />
          </svg>
        </div>
        <div className="p-6 sm:p-7">
        {simulation.description && <p className="text-[1.05rem] whitespace-pre-line text-slate-700">{simulation.description}</p>}

        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {facts.map(([label, value, icon]) => (
            <div key={label} className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70">
              <dt className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                <Icon name={icon} className="size-3.5" />
                {label}
              </dt>
              <dd className="mt-1 text-lg font-black text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>

        {isLearner && (
          <div className="mt-6 space-y-3">
            <ul className="space-y-2 rounded-2xl bg-sky-50/70 p-4 text-sm font-semibold text-slate-700 ring-1 ring-sky-100">
              {[
                'You will make one decision at a time and see immediate feedback after each choice.',
                'Your progress is saved after every step, so you can resume an unfinished run anytime.',
                'At the end of the scenario, you will receive a safety outcome, score, and full debrief.',
              ].map((rule) => (
                <li key={rule} className="flex gap-2.5">
                  <Icon name="checkCircle" className="mt-0.5 size-4.5 text-sky-600" />
                  {rule}
                </li>
              ))}
            </ul>
            {startError && <Alert variant="error">{startError}</Alert>}
            <RequiresConnection />
            <div className="flex flex-wrap items-center gap-3">
              {mine?.inProgressRunId ? (
                <ButtonLink to={`/simulation-runs/${mine.inProgressRunId}`} size="lg" icon="play">
                  Continue run
                </ButtonLink>
              ) : mine?.remaining > 0 ? (
                <Button size="lg" icon="play" onClick={start} isLoading={isStarting} loadingText="Starting…" disabled={!online}>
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
        </div>
      </section>

      {isLearner && runs?.length > 0 && (
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm" aria-labelledby="previous-runs-heading">
          <CardHeader id="previous-runs-heading" title="Your previous runs" icon="history" iconTone="sky" />
          <ul className="mt-4 divide-y divide-slate-100">
            {runs.map((run) => (
              <li key={run.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-extrabold text-slate-900">Run #{run.runNumber}</p>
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
                    className="inline-flex min-h-9 items-center rounded-lg px-2 text-sm font-extrabold text-brand-700 hover:bg-brand-50"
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
