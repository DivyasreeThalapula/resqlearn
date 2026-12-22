import { useCallback, useState } from 'react'
import { RequiresConnection } from '../features/offline/RequiresConnection'
import { useOffline } from '../features/offline/useOffline'
import { Link, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { OPTION_LETTERS } from '../features/quizzes/constants'
import { simulationsApi } from '../features/simulations/api/simulationsApi'
import { RunResult } from '../features/simulations/components/RunResult'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** Interactive player for an in-progress run. Submits choiceId + revision to the server. */
function PlaySimulation({ run, simulationTitle, onUpdated }) {
  const [selectedChoiceId, setSelectedChoiceId] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const steps = run.steps ?? []
  const lastStep = steps.length > 0 ? steps[steps.length - 1] : null
  const currentScene = run.currentScene

  // Every step is decided on the server, so this needs a connection (issue #15).
  const { online } = useOffline()
  const choose = async (choiceId) => {
    setIsSubmitting(true)
    setSelectedChoiceId(choiceId)
    setError('')
    setNotice('')
    try {
      const updated = await simulationsApi.choose(run.id, choiceId, run.revision)
      setSelectedChoiceId(null)
      onUpdated(updated)
    } catch (err) {
      if (err.status === 409) {
        try {
          const latest = await simulationsApi.run(run.id)
          setSelectedChoiceId(null)
          if (latest.status === 'in_progress') {
            setNotice('Your run was updated from another session. Showing the latest scene.')
          }
          onUpdated(latest)
          return
        } catch (reloadErr) {
          setError(reloadErr.message)
        }
      } else {
        setError(err.message)
      }
    } finally {
      setIsSubmitting(false)
      setSelectedChoiceId(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">
            {simulationTitle ?? 'Simulation'} · Run #{run.runNumber}
          </p>
          <p className="text-sm font-medium text-slate-700">
            Step {steps.length + 1} · {steps.length} {steps.length === 1 ? 'decision' : 'decisions'} made
          </p>
        </div>
        <Link to={`/simulations/${run.simulation}`} className="text-sm font-semibold text-brand-600 hover:text-brand-700">
          ← Simulation overview
        </Link>
      </div>

      <div
        className="h-2 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-label="Scenario progress"
        aria-valuemin={0}
        aria-valuemax={Math.max(steps.length + 1, 1)}
        aria-valuenow={steps.length}
      >
        <div
          className="h-full rounded-full bg-brand-600 transition-all"
          style={{ width: `${steps.length === 0 ? 10 : Math.min(90, 20 + steps.length * 15)}%` }}
        />
      </div>

      {notice && <Alert variant="info">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {lastStep && (
        <section
          className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4 sm:p-5"
          aria-live="polite"
          aria-label="Previous choice feedback"
        >
          <p className="text-xs font-semibold tracking-wide text-brand-800 uppercase">
            Step {lastStep.number} feedback · {lastStep.sceneTitle}
          </p>
          <p className="mt-1 text-sm font-medium text-slate-900">You chose: {lastStep.choiceText}</p>
          {lastStep.feedback && <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700">{lastStep.feedback}</p>}
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="scene-title">
        <p className="text-xs font-semibold tracking-wide text-alert-600 uppercase">Current situation</p>
        <h1 id="scene-title" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          {currentScene.title}
        </h1>
        <p className="mt-3 whitespace-pre-line text-slate-700">{currentScene.text}</p>

        <div className="mt-6">
          <RequiresConnection />
        </div>
        <div className="mt-6 space-y-3" role="group" aria-label="Available choices">
          <p className="text-sm font-semibold text-slate-900">What do you do next?</p>
          {currentScene.choices.map((choice, i) => {
            const isChosen = isSubmitting && selectedChoiceId === choice.id
            return (
              <button
                key={choice.id}
                type="button"
                disabled={isSubmitting || !online}
                onClick={() => choose(choice.id)}
                className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-60 ${
                  isChosen
                    ? 'border-brand-500 bg-brand-50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-brand-300 hover:bg-slate-50'
                }`}
              >
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-xs font-bold text-brand-700">
                  {OPTION_LETTERS[i] ?? i + 1}
                </span>
                <span className="min-w-0 flex-1 text-sm font-medium sm:text-base">{choice.text}</span>
              </button>
            )
          })}
        </div>
        {isSubmitting && (
          <p className="mt-3 text-xs text-slate-500" aria-live="polite">
            Submitting your choice…
          </p>
        )}
      </section>

      {steps.length > 1 && (
        <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <summary className="cursor-pointer text-sm font-semibold text-slate-800">
            Earlier steps ({steps.length - 1})
          </summary>
          <ol className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-sm">
            {steps.slice(0, -1).map((step) => (
              <li key={step.number} className="rounded-lg bg-slate-50 p-3">
                <p className="font-medium text-slate-900">
                  Step {step.number}. {step.sceneTitle}
                </p>
                <p className="mt-0.5 text-slate-700">Chose: {step.choiceText}</p>
                {step.feedback && <p className="mt-1 text-xs text-slate-600">{step.feedback}</p>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  )
}

export function SimulationRunPage() {
  const { runId } = useParams()
  const loadRun = useCallback((signal) => simulationsApi.run(runId, signal), [runId])
  const { data: loaded, error, isLoading } = useApiData(loadRun)
  const [override, setOverride] = useState(null)
  const run = override?.id === runId ? override : loaded

  const simulationId = run?.simulation
  const loadSimulation = useCallback(
    (signal) => (simulationId ? simulationsApi.get(simulationId, signal).catch(() => null) : Promise.resolve(null)),
    [simulationId],
  )
  const { data: simulation } = useApiData(loadSimulation)

  useDocumentTitle(run?.status === 'in_progress' ? 'Simulation in progress' : 'Simulation debrief')

  if (!run && isLoading) return <FullPageLoader label="Loading simulation run…" />
  if (!run) {
    return (
      <div className="space-y-4">
        <Alert variant="error">{error?.message ?? 'This simulation run is not available.'}</Alert>
        <Link to="/simulations" className="text-sm font-semibold text-brand-600">
          ← All simulations
        </Link>
      </div>
    )
  }

  if (run.status === 'in_progress') {
    return <PlaySimulation key={run.id} run={run} simulationTitle={simulation?.title} onUpdated={setOverride} />
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm font-semibold">
        <div className="flex flex-wrap gap-4">
          {simulation && (
            <Link to={`/simulations/${simulation.id}`} className="text-brand-600 hover:text-brand-700">
              ← {simulation.title}
            </Link>
          )}
          <Link to="/simulation-runs" className="text-brand-600 hover:text-brand-700">
            My simulation runs
          </Link>
        </div>
      </div>
      <RunResult run={run} simulationTitle={simulation?.title} />
    </div>
  )
}
