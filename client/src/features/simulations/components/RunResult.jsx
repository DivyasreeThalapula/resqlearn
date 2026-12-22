import { Icon } from '../../../components/ui/Icon'
import { Illustration } from '../../../components/ui/Illustration'
import { ProgressRing } from '../../learning/components/ProgressBar'
import { formatDateTime } from '../constants'
import { OutcomeBadge, SafetyRatingBadge } from './SimulationBadges'

const STEP_DOT = {
  safe: 'bg-emerald-500 text-white',
  partial: 'bg-alert-400 text-alert-950',
  unsafe: 'bg-red-500 text-white',
}
const STEP_ICON = { safe: 'check', partial: 'alertTriangle', unsafe: 'x' }
const HERO = {
  safe: { box: 'bg-emerald-50 ring-emerald-200', title: 'You kept everyone safe!', art: 'celebrate', tone: 'brand' },
  partial: { box: 'bg-alert-50 ring-alert-200', title: 'Nearly there, a few choices to rethink', art: 'compass', tone: 'amber' },
  unsafe: { box: 'bg-red-50 ring-red-200', title: 'This one was tough. Try again!', art: 'compass', tone: 'amber' },
}

/** A finished simulation run: outcome, score, ending debrief, and rated decision path. */
export function RunResult({ run, simulationTitle }) {
  const percentage = run.maxPoints > 0 ? Math.round((run.pointsEarned / run.maxPoints) * 100) : 0
  const hero = HERO[run.outcome] ?? { box: 'bg-sky-50 ring-sky-200', title: 'Scenario complete', art: 'compass', tone: 'sky' }

  return (
    <div className="space-y-6">
      <section className={`animate-rise-in rounded-3xl p-6 ring-1 sm:p-8 ${hero.box}`}>
        <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr_auto]">
          <div className="rounded-full bg-white p-2 shadow-sm">
            <ProgressRing value={percentage} size={104} stroke={10} label="Your score" tone={hero.tone} />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-600">
              {simulationTitle ? `${simulationTitle} · ` : ''}Run #{run.runNumber} · completed {formatDateTime(run.completedAt)}
            </p>
            <p className="mt-2 text-2xl font-black text-slate-900 sm:text-3xl">{hero.title}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="text-3xl font-black tracking-tight text-slate-900 tabular-nums">
                {run.pointsEarned} <span className="text-lg font-bold text-slate-500">/ {run.maxPoints} pts</span>
              </p>
              <OutcomeBadge outcome={run.outcome} />
            </div>
          </div>
          <Illustration name={hero.art} className="hidden h-32 w-44 lg:block" />
        </div>

        {run.ending && (
          <div className="mt-6 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70 sm:p-6">
            <h2 className="text-lg font-extrabold text-slate-900">{run.ending.title}</h2>
            <p className="mt-2 text-sm whitespace-pre-line text-slate-700">{run.ending.text}</p>
            <div className="mt-4 flex gap-3 rounded-xl bg-sky-50 p-4">
              <Icon name="lightbulb" className="size-5 text-sky-600" />
              <div>
                <p className="text-xs font-extrabold tracking-wide text-sky-800 uppercase">Debrief</p>
                <p className="mt-1 text-sm whitespace-pre-line text-slate-800">{run.ending.debrief}</p>
              </div>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="decision-path-heading" className="space-y-4">
        <h2 id="decision-path-heading" className="text-xl font-extrabold text-slate-900">
          Your decision path ({run.steps.length} {run.steps.length === 1 ? 'step' : 'steps'})
        </h2>

        <ol className="relative space-y-4">
          {run.steps.map((step, index) => (
            <li key={step.number} className="relative pl-14">
              {index < run.steps.length - 1 && <span className="absolute top-11 bottom-[-1rem] left-[1.15rem] w-0.5 bg-slate-200" aria-hidden="true" />}
              <span
                className={`absolute top-1 left-0 flex size-10 items-center justify-center rounded-full ring-4 ring-slate-50 ${
                  STEP_DOT[step.safetyRating] ?? 'bg-slate-300 text-white'
                }`}
                aria-hidden="true"
              >
                <Icon name={STEP_ICON[step.safetyRating] ?? 'flag'} className="size-4.5" strokeWidth={2.6} />
              </span>
              <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 font-extrabold text-slate-900">
                    <span className="text-slate-500">Step {step.number}.</span> {step.sceneTitle ?? 'Scene'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <SafetyRatingBadge rating={step.safetyRating} />
                    {step.points != null && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-extrabold text-slate-700">
                        +{step.points} {step.points === 1 ? 'pt' : 'pts'}
                      </span>
                    )}
                  </div>
                </div>

                {step.sceneText && <p className="mt-2 text-sm whitespace-pre-line text-slate-600">{step.sceneText}</p>}

                <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 ring-1 ring-slate-200/70">
                  <span className="font-extrabold">You chose: </span>
                  {step.choiceText ?? 'Unknown choice'}
                </div>

                {step.feedback && (
                  <p className="mt-3 text-sm whitespace-pre-line text-slate-700">
                    <span className="font-extrabold">Feedback: </span>
                    {step.feedback}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
