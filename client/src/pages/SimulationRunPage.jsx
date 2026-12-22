import { useCallback, useState } from 'react'
import { RequiresConnection } from '../features/offline/RequiresConnection'
import { useOffline } from '../features/offline/useOffline'
import { Link, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { ButtonLink } from '../components/ui/Button'
import { IconTile } from '../components/ui/Card'
import { Icon } from '../components/ui/Icon'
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
        <div className="flex min-w-0 items-center gap-3">
          <IconTile name="compass" tone="sky" />
          <div className="min-w-0">
            <p className="truncate font-extrabold text-slate-900">{simulationTitle ?? 'Simulation'}</p>
            <p className="text-sm font-semibold text-slate-500">
              Run #{run.runNumber} · Step {steps.length + 1} · {steps.length} {steps.length === 1 ? 'decision' : 'decisions'} made
            </p>
          </div>
        </div>
        <ButtonLink to={`/simulations/${run.simulation}`} variant="ghost" size="sm" icon="arrowLeft">
          Simulation overview
        </ButtonLink>
      </div>

      <div className="flex items-center gap-1.5" role="progressbar" aria-label="Scenario progress" aria-valuemin={0} aria-valuemax={Math.max(steps.length + 1, 1)} aria-valuenow={steps.length}>
        {steps.map((step) => (
          <span
            key={step.number}
            className={`h-2.5 flex-1 rounded-full ${
              step.safetyRating === 'unsafe' ? 'bg-red-300' : step.safetyRating === 'partial' ? 'bg-alert-300' : 'bg-emerald-400'
            }`}
          />
        ))}
        <span className="h-2.5 flex-1 animate-shimmer rounded-full bg-sky-400" />
        <span className="h-2.5 flex-[2] rounded-full bg-slate-200" />
      </div>

      {notice && <Alert variant="info">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {lastStep && (
        <section
          key={lastStep.number}
          className="animate-rise-in flex gap-3 rounded-3xl border border-brand-200 bg-brand-50 p-4 sm:p-5"
          aria-live="polite"
          aria-label="Previous choice feedback"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-xs">
            <Icon name="lightbulb" className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold tracking-wide text-brand-800 uppercase">
              Step {lastStep.number} feedback · {lastStep.sceneTitle}
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900">You chose: {lastStep.choiceText}</p>
            {lastStep.feedback && <p className="mt-1.5 text-sm whitespace-pre-line text-slate-700">{lastStep.feedback}</p>}
          </div>
        </section>
      )}

      <section key={currentScene.title} className="animate-rise-in overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm" aria-labelledby="scene-title">
        <div className="relative overflow-hidden bg-sky-50 px-5 pt-6 pb-8 sm:px-8">
          <span className="absolute -top-16 -right-10 size-44 rounded-full bg-sky-100" aria-hidden="true" />
          <svg viewBox="0 0 200 40" className="absolute inset-x-0 bottom-0 h-8 w-full" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 26c30-12 60-14 100-4s70 10 100-2v20H0z" className="fill-white" />
          </svg>
          <p className="relative inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-extrabold tracking-wide text-alert-700 uppercase shadow-xs">
            <Icon name="alertTriangle" className="size-3.5" />
            Current situation
          </p>
          <h1 id="scene-title" className="relative mt-3 text-2xl font-black tracking-tight text-slate-900 sm:text-[1.75rem]">
            {currentScene.title}
          </h1>
        </div>
        <div className="px-5 pb-6 sm:px-8 sm:pb-8">
          <p className="text-[1.05rem] leading-relaxed whitespace-pre-line text-slate-700">{currentScene.text}</p>

          <div className="mt-6">
            <RequiresConnection />
          </div>
          <div className="mt-6 space-y-3" role="group" aria-label="Available choices">
            <p className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <Icon name="target" className="size-4.5 text-brand-600" />
              What do you do next?
            </p>
            {currentScene.choices.map((choice, i) => {
              const isChosen = isSubmitting && selectedChoiceId === choice.id
              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={isSubmitting || !online}
                  onClick={() => choose(choice.id)}
                  className={`group flex w-full items-center gap-4 rounded-2xl border-2 p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-60 ${
                    isChosen
                      ? 'border-brand-500 bg-brand-50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-800 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-sm'
                  }`}
                >
                  <span
                    className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-black transition-colors ${
                      isChosen ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 group-hover:bg-brand-100 group-hover:text-brand-800'
                    }`}
                  >
                    {OPTION_LETTERS[i] ?? i + 1}
                  </span>
                  <span className="min-w-0 flex-1 font-bold sm:text-[1.02rem]">{choice.text}</span>
                  <Icon name="arrowRight" className="size-5 text-slate-300 transition-colors group-hover:text-brand-600" />
                </button>
              )
            })}
          </div>
          {isSubmitting && (
            <p className="mt-3 text-xs font-bold text-slate-500" aria-live="polite">
              Submitting your choice…
            </p>
          )}
        </div>
      </section>

      {steps.length > 1 && (
        <details className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <summary className="cursor-pointer rounded-lg px-1 text-sm font-extrabold text-slate-800">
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
      <div className="flex flex-wrap gap-2">
        {simulation && (
          <ButtonLink to={`/simulations/${simulation.id}`} variant="ghost" size="sm" icon="arrowLeft">
            {simulation.title}
          </ButtonLink>
        )}
        <ButtonLink to="/simulation-runs" variant="ghost" size="sm" icon="history">
          My simulation runs
        </ButtonLink>
      </div>
      <RunResult run={run} simulationTitle={simulation?.title} />
    </div>
  )
}
