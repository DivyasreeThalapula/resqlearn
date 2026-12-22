import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { OPTION_LETTERS } from '../../quizzes/constants'
import { SCENE_TYPES } from '../constants'
import { OutcomeBadge, SafetyRatingBadge } from './SimulationBadges'

/**
 * Pure client-side draft preview. Steps through the in-memory scenario without
 * calling any learner run-start or choice-submission endpoints.
 */
export function DraftPreviewModal({ open, onClose, simulationTitle, scenario }) {
  const scenes = scenario?.scenes ?? []
  const sceneMap = new Map(scenes.map((s) => [s.key, s]))

  const [currentKey, setCurrentKey] = useState(scenario?.startScene ?? null)
  const [steps, setSteps] = useState([])
  const [visited, setVisited] = useState(() => (scenario?.startScene ? [scenario.startScene] : []))
  const [previewError, setPreviewError] = useState('')

  const restart = () => {
    const start = scenario?.startScene ?? null
    setCurrentKey(start)
    setSteps([])
    setVisited(start ? [start] : [])
    setPreviewError('')
  }

  const scene = currentKey ? sceneMap.get(currentKey) : null
  const lastStep = steps.length > 0 ? steps[steps.length - 1] : null
  const totalPoints = steps.reduce((sum, s) => sum + (Number(s.points) || 0), 0)

  const choose = (choice) => {
    setPreviewError('')
    const next = sceneMap.get(choice.nextScene)
    if (!next) {
      setPreviewError(`Destination scene "${choice.nextScene || 'unset'}" does not exist yet in this draft.`)
      return
    }
    if (visited.includes(next.key)) {
      setPreviewError(`Loop detected: "${next.title || next.key}" was already visited in this preview.`)
      return
    }
    setSteps((prev) => [
      ...prev,
      {
        number: prev.length + 1,
        sceneTitle: scene.title || scene.key,
        choiceText: choice.text,
        feedback: choice.feedback,
        safetyRating: choice.safetyRating,
        points: Number(choice.points) || 0,
      },
    ])
    setVisited((prev) => [...prev, next.key])
    setCurrentKey(next.key)
  }

  return (
    <Modal open={open} onClose={onClose} title={`Draft preview: ${simulationTitle || 'Simulation'}`}>
      <div className="space-y-4">
        <Alert variant="info">
          Draft preview mode — no learner run is recorded and unsaved editor changes are included.
        </Alert>

        {previewError && <Alert variant="error">{previewError}</Alert>}

        {!scene ? (
          <Alert variant="error">
            {scenario?.startScene
              ? `Start scene "${scenario.startScene}" was not found.`
              : 'Select a starting scene before previewing.'}
          </Alert>
        ) : scene.type === SCENE_TYPES.ENDING ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Preview ending</span>
                <OutcomeBadge outcome={scene.outcome} />
              </div>
              <h3 className="mt-2 text-lg font-bold text-slate-900">{scene.title || 'Untitled ending'}</h3>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{scene.text}</p>
              {scene.debrief && (
                <div className="mt-3 border-t border-slate-200 pt-3">
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Debrief</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-slate-800">{scene.debrief}</p>
                </div>
              )}
              <p className="mt-3 text-sm font-semibold text-slate-900">Preview score: {totalPoints} pts</p>
            </div>

            {steps.length > 0 && (
              <ol className="space-y-2 text-sm">
                {steps.map((step) => (
                  <li key={step.number} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        Step {step.number}: {step.choiceText}
                      </span>
                      <SafetyRatingBadge rating={step.safetyRating} />
                    </div>
                    {step.feedback && <p className="mt-1 text-xs text-slate-600">{step.feedback}</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {lastStep && (
              <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-3 text-sm">
                <p className="font-semibold text-brand-900">
                  Step {lastStep.number} feedback ({lastStep.choiceText})
                </p>
                <p className="mt-1 text-slate-700">{lastStep.feedback}</p>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">
                Scene: {scene.key} · Step {steps.length + 1}
              </p>
              <h3 className="mt-1 text-lg font-bold text-slate-900">{scene.title || 'Untitled scene'}</h3>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{scene.text}</p>

              <div className="mt-4 space-y-2">
                {(scene.choices ?? []).length === 0 ? (
                  <p className="text-sm text-slate-500">This decision scene has no choices yet.</p>
                ) : (
                  scene.choices.map((choice, idx) => (
                    <button
                      key={choice.id ?? `${scene.key}-c-${idx}`}
                      type="button"
                      onClick={() => choose(choice)}
                      className="flex w-full items-start gap-2 rounded-lg border border-slate-200 p-3 text-left text-sm hover:border-brand-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-600"
                    >
                      <span className="font-bold text-brand-700">{OPTION_LETTERS[idx] ?? idx + 1}.</span>
                      <span className="min-w-0 flex-1 font-medium text-slate-800">{choice.text || 'Untitled choice'}</span>
                      <span className="text-xs text-slate-500">→ {choice.nextScene || '?'}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-3">
          <Button variant="secondary" type="button" onClick={restart}>
            Restart preview
          </Button>
          <Button variant="secondary" type="button" onClick={onClose}>
            Close preview
          </Button>
        </div>
      </div>
    </Modal>
  )
}
