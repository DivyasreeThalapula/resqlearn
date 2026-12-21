import { formatDateTime } from '../constants'
import { OutcomeBadge, SafetyRatingBadge } from './SimulationBadges'

const STEP_BORDER = {
  safe: 'border-emerald-200 bg-emerald-50/40',
  partial: 'border-alert-200 bg-alert-50/40',
  unsafe: 'border-red-200 bg-red-50/40',
}

/** A finished simulation run: outcome, score, ending debrief, and rated decision path. */
export function RunResult({ run, simulationTitle }) {
  const percentage = run.maxPoints > 0 ? Math.round((run.pointsEarned / run.maxPoints) * 100) : 0

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-sm text-slate-500">
          {simulationTitle ? `${simulationTitle} · ` : ''}Run #{run.runNumber} · completed {formatDateTime(run.completedAt)}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            {run.pointsEarned} <span className="text-lg font-medium text-slate-500">/ {run.maxPoints} pts</span>
          </p>
          <span className="text-sm font-semibold text-slate-600">({percentage}%)</span>
          <OutcomeBadge outcome={run.outcome} />
        </div>

        {run.ending && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-slate-900">{run.ending.title}</h2>
            <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{run.ending.text}</p>
            <div className="mt-4 border-t border-slate-200 pt-3">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Debrief</p>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-800">{run.ending.debrief}</p>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="decision-path-heading" className="space-y-4">
        <h2 id="decision-path-heading" className="text-lg font-semibold text-slate-900">
          Your decision path ({run.steps.length} {run.steps.length === 1 ? 'step' : 'steps'})
        </h2>

        <ol className="space-y-4">
          {run.steps.map((step) => (
            <li
              key={step.number}
              className={`rounded-2xl border bg-white p-5 shadow-sm ${STEP_BORDER[step.safetyRating] ?? 'border-slate-200'}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="min-w-0 flex-1 font-semibold text-slate-900">
                  <span className="text-slate-500">Step {step.number}.</span> {step.sceneTitle ?? 'Scene'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <SafetyRatingBadge rating={step.safetyRating} />
                  {step.points != null && (
                    <span className="text-xs font-semibold text-slate-600">
                      +{step.points} {step.points === 1 ? 'pt' : 'pts'}
                    </span>
                  )}
                </div>
              </div>

              {step.sceneText && <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{step.sceneText}</p>}

              <div className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900">
                <span className="font-semibold">You chose: </span>
                {step.choiceText ?? 'Unknown choice'}
              </div>

              {step.feedback && (
                <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm whitespace-pre-line text-slate-700">
                  <span className="font-semibold">Feedback: </span>
                  {step.feedback}
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
