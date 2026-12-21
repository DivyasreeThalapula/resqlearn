import { formatDateTime } from '../quizzes/constants'

export { formatDateTime }

export const SIMULATION_STATUSES = Object.freeze({
  DRAFT: 'draft',
  PUBLISHED: 'published',
})

export const RUN_STATUSES = Object.freeze({
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
})

export const SCENE_TYPES = Object.freeze({
  DECISION: 'decision',
  ENDING: 'ending',
})

export const SAFETY_RATINGS = Object.freeze(['safe', 'partial', 'unsafe'])

export const SAFETY_RATING_LABELS = Object.freeze({
  safe: 'Safe',
  partial: 'Partially safe',
  unsafe: 'Unsafe',
})

export const OUTCOME_LABELS = Object.freeze({
  safe: 'Safe outcome',
  partial: 'Partially safe outcome',
  unsafe: 'Unsafe outcome',
})

export const SCENE_KEY_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/

export const SIMULATION_LIMITS = Object.freeze({
  titleMin: 3,
  titleMax: 150,
  descriptionMax: 2000,
  sceneTitleMin: 2,
  sceneTitleMax: 100,
  sceneTextMin: 5,
  sceneTextMax: 2000,
  scenesMax: 40,
  choicesMin: 2,
  choicesMax: 4,
  choiceTextMin: 2,
  choiceTextMax: 300,
  feedbackMin: 3,
  feedbackMax: 1000,
  debriefMin: 3,
  debriefMax: 2000,
  pointsMax: 100,
  maxRunsMax: 20,
})
