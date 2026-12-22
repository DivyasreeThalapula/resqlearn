import { useMemo, useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Select } from '../../../components/ui/Select'
import { TextArea } from '../../../components/ui/TextArea'
import { TextField } from '../../../components/ui/TextField'
import { SAFETY_RATINGS, SAFETY_RATING_LABELS, SCENE_TYPES, SIMULATION_LIMITS as L } from '../constants'
import { groupProblemsByScene, scenarioProblems, toSceneKeySlug } from '../graphValidation'

const makeDecisionScene = (existingKeys) => {
  const key = toSceneKeySlug(existingKeys.length === 0 ? 'start' : 'scene', existingKeys)
  return {
    key,
    type: SCENE_TYPES.DECISION,
    title: existingKeys.length === 0 ? 'Opening situation' : 'New decision',
    text: '',
    choices: [],
  }
}

const makeEndingScene = (existingKeys) => ({
  key: toSceneKeySlug('ending', existingKeys),
  type: SCENE_TYPES.ENDING,
  title: 'Scenario outcome',
  text: '',
  outcome: 'safe',
  debrief: '',
})

const makeChoice = (defaultTarget = '') => ({
  text: '',
  nextScene: defaultTarget,
  feedback: '',
  safetyRating: 'safe',
  points: 0,
})

/**
 * Branching scenario editor for draft simulations. Keeps unsaved edits intact
 * when saving or publishing fails, and maps both client and server problems
 * directly to individual scene cards.
 */
export function ScenarioManager({
  scenario,
  isPublished,
  isInReview = false,
  serverProblems = [],
  onSave,
  onChange,
  isSaving,
  saveError,
  saveNotice,
}) {
  const isReadOnly = isPublished || isInReview
  const scenes = scenario.scenes ?? []
  const [selectedKey, setSelectedKey] = useState(() => scenario.startScene || scenes[0]?.key || null)
  const [localState, setLocalState] = useState(scenario)

  // Keep selectedKey valid if scenes changed.
  const activeScenes = localState.scenes ?? []
  const activeKey = activeScenes.some((s) => s.key === selectedKey) ? selectedKey : activeScenes[0]?.key ?? null
  const activeScene = activeScenes.find((s) => s.key === activeKey) ?? null

  const updateScenario = (updater) => {
    setLocalState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      onChange?.(next)
      return next
    })
  }

  const clientProblems = useMemo(() => scenarioProblems(localState), [localState])
  const combinedProblems = serverProblems.length > 0 ? serverProblems : clientProblems
  const { globalProblems, byScene } = useMemo(() => groupProblemsByScene(combinedProblems), [combinedProblems])

  const decisionScenes = activeScenes.filter((s) => s.type === SCENE_TYPES.DECISION)
  const destinationOptions = [
    { value: '', label: 'Choose destination scene…' },
    ...activeScenes
      .filter((s) => s.key !== activeScene?.key)
      .map((s) => ({ value: s.key, label: `${s.title || s.key} (${s.key})` })),
  ]

  const addScene = (type) => {
    const keys = activeScenes.map((s) => s.key)
    const nextScene = type === SCENE_TYPES.ENDING ? makeEndingScene(keys) : makeDecisionScene(keys)
    updateScenario((prev) => ({
      ...prev,
      startScene: prev.startScene ?? (type === SCENE_TYPES.DECISION ? nextScene.key : null),
      scenes: [...prev.scenes, nextScene],
    }))
    setSelectedKey(nextScene.key)
  }

  const updateScene = (key, patch) => {
    updateScenario((prev) => {
      const nextKey = patch.key ?? key
      const nextScenes = prev.scenes.map((s) => (s.key === key ? { ...s, ...patch } : s))
      // Update any choice pointing to `key` if key was renamed.
      const relinked =
        nextKey !== key
          ? nextScenes.map((s) =>
              s.type === SCENE_TYPES.DECISION
                ? { ...s, choices: (s.choices ?? []).map((c) => (c.nextScene === key ? { ...c, nextScene: nextKey } : c)) }
                : s,
            )
          : nextScenes
      return {
        ...prev,
        startScene: prev.startScene === key ? nextKey : prev.startScene,
        scenes: relinked,
      }
    })
    if (patch.key && patch.key !== key) setSelectedKey(patch.key)
  }

  const removeScene = (key) => {
    updateScenario((prev) => {
      const remaining = prev.scenes.filter((s) => s.key !== key)
      return {
        ...prev,
        startScene: prev.startScene === key ? remaining.find((s) => s.type === SCENE_TYPES.DECISION)?.key ?? null : prev.startScene,
        scenes: remaining,
      }
    })
  }

  const addChoice = (sceneKey) => {
    const fallbackTarget = activeScenes.find((s) => s.key !== sceneKey)?.key ?? ''
    updateScenario((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) =>
        s.key === sceneKey ? { ...s, choices: [...(s.choices ?? []), makeChoice(fallbackTarget)] } : s,
      ),
    }))
  }

  const updateChoice = (sceneKey, index, patch) => {
    updateScenario((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) =>
        s.key === sceneKey
          ? { ...s, choices: (s.choices ?? []).map((c, i) => (i === index ? { ...c, ...patch } : c)) }
          : s,
      ),
    }))
  }

  const removeChoice = (sceneKey, index) => {
    updateScenario((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) =>
        s.key === sceneKey ? { ...s, choices: (s.choices ?? []).filter((_, i) => i !== index) } : s,
      ),
    }))
  }

  const incomingFrom = activeScene
    ? activeScenes
        .filter((s) => s.type === SCENE_TYPES.DECISION && (s.choices ?? []).some((c) => c.nextScene === activeScene.key))
        .map((s) => s.title || s.key)
    : []

  const handleSave = () => {
    const payload = {
      startScene: localState.startScene || null,
      scenes: activeScenes.map((s) =>
        s.type === SCENE_TYPES.ENDING
          ? {
              key: s.key.trim(),
              type: SCENE_TYPES.ENDING,
              title: s.title.trim(),
              text: s.text.trim(),
              outcome: s.outcome,
              debrief: (s.debrief ?? '').trim(),
            }
          : {
              key: s.key.trim(),
              type: SCENE_TYPES.DECISION,
              title: s.title.trim(),
              text: s.text.trim(),
              choices: (s.choices ?? []).map((c) => ({
                ...(c.id ? { id: c.id } : {}),
                text: c.text.trim(),
                nextScene: c.nextScene,
                feedback: c.feedback.trim(),
                safetyRating: c.safetyRating,
                points: Number(c.points) || 0,
              })),
            },
      ),
    }
    onSave(payload, localState)
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="scenario-editor-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="scenario-editor-heading" className="text-lg font-extrabold text-slate-900">
            Scenario scenes ({activeScenes.length}/{L.scenesMax})
          </h2>
          <p className="text-sm text-slate-600">
            Build decision scenes and endings, connect choices to destinations, and set the starting scene.
          </p>
        </div>
        {!isReadOnly && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" type="button" onClick={() => addScene(SCENE_TYPES.DECISION)} disabled={activeScenes.length >= L.scenesMax}>
              + Decision scene
            </Button>
            <Button variant="secondary" type="button" onClick={() => addScene(SCENE_TYPES.ENDING)} disabled={activeScenes.length >= L.scenesMax}>
              + Ending scene
            </Button>
            <Button type="button" onClick={handleSave} isLoading={isSaving} loadingText="Saving…">
              Save scenario
            </Button>
          </div>
        )}
      </div>

      {isInReview && (
        <Alert variant="info">This simulation is in review. Return it to draft before editing its scenes or choices.</Alert>
      )}
      {isPublished && (
        <Alert variant="info">Move this simulation back to draft before editing its scenes or choices.</Alert>
      )}
      {saveNotice && <Alert variant="success">{saveNotice}</Alert>}
      {saveError && <Alert variant="error">{saveError}</Alert>}

      {globalProblems.length > 0 && (
        <Alert variant="error">
          <p className="font-semibold">Scenario readiness checks:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {globalProblems.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        </Alert>
      )}

      <div className="max-w-sm">
        <Select
          label="Starting scene"
          disabled={isReadOnly}
          value={localState.startScene ?? ''}
          onChange={(e) => updateScenario((prev) => ({ ...prev, startScene: e.target.value || null }))}
          options={[
            { value: '', label: 'Select starting decision scene…' },
            ...decisionScenes.map((s) => ({ value: s.key, label: `${s.title || s.key} (${s.key})` })),
          ]}
        />
      </div>

      {activeScenes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">
          No scenes yet. Add a decision scene to begin building your scenario.
        </p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
          <nav aria-label="Scenario scenes" className="space-y-2">
            {activeScenes.map((scene) => {
              const sceneErrs = byScene[scene.key] ?? []
              const isSelected = scene.key === activeKey
              const isStart = localState.startScene === scene.key
              return (
                <button
                  key={scene.key}
                  type="button"
                  onClick={() => setSelectedKey(scene.key)}
                  className={`flex w-full flex-col gap-1 rounded-xl border p-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-brand-600 ${
                    isSelected
                      ? 'border-brand-500 bg-brand-50/70'
                      : sceneErrs.length > 0
                        ? 'border-red-300 bg-red-50/40 hover:bg-red-50'
                        : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-semibold text-slate-900">{scene.title || scene.key}</span>
                    <Badge tone={scene.type === SCENE_TYPES.ENDING ? 'green' : 'blue'}>
                      {scene.type === SCENE_TYPES.ENDING ? 'Ending' : 'Decision'}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{scene.key}</span>
                    {isStart && <span className="font-semibold text-brand-700">· Start</span>}
                    {sceneErrs.length > 0 && (
                      <span className="font-semibold text-red-700">· {sceneErrs.length} {sceneErrs.length === 1 ? 'issue' : 'issues'}</span>
                    )}
                  </div>
                </button>
              )
            })}
          </nav>

          {activeScene && (
            <div className="space-y-4 rounded-xl border border-slate-200 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  {activeScene.type === SCENE_TYPES.ENDING ? 'Ending scene' : 'Decision scene'}: {activeScene.key}
                </h3>
                {!isReadOnly && (
                  <Button variant="secondary" type="button" className="text-red-700" onClick={() => removeScene(activeScene.key)}>
                    Delete scene
                  </Button>
                )}
              </div>

              {(byScene[activeScene.key] ?? []).length > 0 && (
                <Alert variant="error">
                  <ul className="list-disc space-y-0.5 pl-4">
                    {byScene[activeScene.key].map((msg) => (
                      <li key={msg}>{msg}</li>
                    ))}
                  </ul>
                </Alert>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label="Scene title"
                  disabled={isReadOnly}
                  value={activeScene.title}
                  onChange={(e) => updateScene(activeScene.key, { title: e.target.value })}
                  maxLength={L.sceneTitleMax}
                />
                <TextField
                  label="Scene key (slug)"
                  disabled={isReadOnly}
                  value={activeScene.key}
                  onChange={(e) => updateScene(activeScene.key, { key: e.target.value })}
                  maxLength={40}
                />
              </div>

              <TextArea
                label="Scene narrative"
                disabled={isReadOnly}
                rows={3}
                value={activeScene.text}
                onChange={(e) => updateScene(activeScene.key, { text: e.target.value })}
                maxLength={L.sceneTextMax}
              />

              <p className="text-xs text-slate-500">
                Reached from: {incomingFrom.length > 0 ? incomingFrom.join(', ') : localState.startScene === activeScene.key ? 'Simulation start' : 'No incoming choices yet'}
              </p>

              {activeScene.type === SCENE_TYPES.ENDING ? (
                <div className="space-y-3 border-t border-slate-200 pt-4">
                  <Select
                    label="Ending outcome"
                    disabled={isReadOnly}
                    value={activeScene.outcome ?? 'safe'}
                    onChange={(e) => updateScene(activeScene.key, { outcome: e.target.value })}
                    options={SAFETY_RATINGS.map((r) => ({ value: r, label: SAFETY_RATING_LABELS[r] }))}
                  />
                  <TextArea
                    label="Debrief"
                    disabled={isReadOnly}
                    rows={3}
                    value={activeScene.debrief ?? ''}
                    onChange={(e) => updateScene(activeScene.key, { debrief: e.target.value })}
                    maxLength={L.debriefMax}
                  />
                </div>
              ) : (
                <div className="space-y-3 border-t border-slate-200 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-900">
                      Choices ({(activeScene.choices ?? []).length}/{L.choicesMax})
                    </h4>
                    {!isReadOnly && (
                      <Button
                        variant="secondary"
                        type="button"
                        onClick={() => addChoice(activeScene.key)}
                        disabled={(activeScene.choices ?? []).length >= L.choicesMax}
                      >
                        + Add choice
                      </Button>
                    )}
                  </div>

                  {(activeScene.choices ?? []).map((choice, idx) => (
                    <div key={choice.id ?? `${activeScene.key}-choice-${idx}`} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Choice {idx + 1}</span>
                        {!isReadOnly && (
                          <button
                            type="button"
                            onClick={() => removeChoice(activeScene.key, idx)}
                            className="text-xs font-semibold text-red-700 hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <TextField
                        label="Choice text"
                        disabled={isReadOnly}
                        value={choice.text}
                        onChange={(e) => updateChoice(activeScene.key, idx, { text: e.target.value })}
                        maxLength={L.choiceTextMax}
                      />

                      <div className="grid gap-3 sm:grid-cols-3">
                        <Select
                          label="Next scene"
                          disabled={isReadOnly}
                          value={choice.nextScene}
                          onChange={(e) => updateChoice(activeScene.key, idx, { nextScene: e.target.value })}
                          options={destinationOptions}
                        />
                        <Select
                          label="Safety rating"
                          disabled={isReadOnly}
                          value={choice.safetyRating}
                          onChange={(e) => updateChoice(activeScene.key, idx, { safetyRating: e.target.value })}
                          options={SAFETY_RATINGS.map((r) => ({ value: r, label: SAFETY_RATING_LABELS[r] }))}
                        />
                        <TextField
                          label="Points"
                          type="number"
                          disabled={isReadOnly}
                          min={0}
                          max={L.pointsMax}
                          value={choice.points}
                          onChange={(e) => updateChoice(activeScene.key, idx, { points: e.target.value })}
                        />
                      </div>

                      <TextArea
                        label="Feedback shown after choosing"
                        disabled={isReadOnly}
                        rows={2}
                        value={choice.feedback}
                        onChange={(e) => updateChoice(activeScene.key, idx, { feedback: e.target.value })}
                        maxLength={L.feedbackMax}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
