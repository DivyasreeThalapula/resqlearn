import { SCENE_KEY_PATTERN, SCENE_TYPES, SIMULATION_LIMITS as L } from './constants'

const { DECISION, ENDING } = SCENE_TYPES

/**
 * Mirrors server/src/modules/simulations/simulation.graph.js so the editor can
 * show live validation problems grouped by scene before publishing.
 */
export const scenarioProblems = ({ startScene, scenes = [] }) => {
  const problems = []
  const about = (scene, message) =>
    problems.push(scene ? { field: scene.key, message: `Scene "${scene.title || scene.key}": ${message}` } : { field: null, message })

  if (scenes.length === 0) return [{ field: null, message: 'Add at least one scene before publishing' }]

  const byKey = new Map(scenes.map((scene) => [scene.key, scene]))
  const forward = (scene) => (scene.type === DECISION ? (scene.choices ?? []) : [])

  if (byKey.size !== scenes.length) about(null, 'Scene keys must all be different')
  for (const scene of scenes) {
    if (!SCENE_KEY_PATTERN.test(scene.key ?? '')) {
      about(scene, 'scene key must use lowercase letters, numbers and dashes (up to 40 characters)')
    }
  }

  const start = byKey.get(startScene)
  if (!start) about(null, 'Choose the scene where the simulation starts')
  else if (start.type !== DECISION) about(start, 'the starting scene must be a decision, not an ending')
  if (!scenes.some((scene) => scene.type === ENDING)) about(null, 'Add at least one ending')

  for (const scene of scenes) {
    const choices = scene.choices ?? []
    if (scene.type === ENDING) {
      if (choices.length > 0) about(scene, "an ending can't have choices")
      if (!scene.outcome) about(scene, 'this ending needs an outcome (safe, partial or unsafe)')
      if (!scene.debrief?.trim()) about(scene, 'this ending needs a debrief')
      continue
    }
    if (choices.length < L.choicesMin || choices.length > L.choicesMax) {
      about(scene, `needs ${L.choicesMin}–${L.choicesMax} choices (it has ${choices.length})`)
    }
    for (const choice of choices) {
      if (!byKey.has(choice.nextScene)) {
        about(scene, `the choice "${choice.text || 'Untitled'}" leads to a scene that doesn't exist`)
      }
    }
  }

  const state = new Map()
  const visit = (scene) => {
    state.set(scene.key, 'open')
    for (const choice of forward(scene)) {
      const next = byKey.get(choice.nextScene)
      if (!next) continue
      if (state.get(next.key) === 'open') {
        about(scene, `the choice "${choice.text || 'Untitled'}" leads back to "${next.title || next.key}", and simulations can't loop`)
      } else if (!state.has(next.key)) {
        visit(next)
      }
    }
    state.set(scene.key, 'done')
  }
  for (const scene of scenes) if (!state.has(scene.key)) visit(scene)

  if (start) {
    const reached = new Set([start.key])
    const queue = [start]
    while (queue.length > 0) {
      for (const choice of forward(queue.shift())) {
        const next = byKey.get(choice.nextScene)
        if (next && !reached.has(next.key)) {
          reached.add(next.key)
          queue.push(next)
        }
      }
    }
    for (const scene of scenes) if (!reached.has(scene.key)) about(scene, "this scene can't be reached from the start")
  }

  return problems
}

/**
 * Groups `{ field, message }` problems (from client scenarioProblems or 409
 * server publish responses) into global problems and per-sceneKey problem lists.
 */
export const groupProblemsByScene = (problems = []) => {
  const globalProblems = []
  const byScene = {}
  for (const item of problems) {
    if (!item?.message) continue
    if (item.field) {
      byScene[item.field] = [...(byScene[item.field] ?? []), item.message]
    } else {
      globalProblems.push(item.message)
    }
  }
  return { globalProblems, byScene }
}

/** Converts a title into a valid scene key slug. */
export const toSceneKeySlug = (title, existingKeys = []) => {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 34) || 'scene'
  const used = new Set(existingKeys)
  if (!used.has(base)) return base
  let n = 2
  while (used.has(`${base}-${n}`)) n += 1
  return `${base}-${n}`
}
