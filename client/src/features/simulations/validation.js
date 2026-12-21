import { SIMULATION_LIMITS as L } from './constants'

export const validateSimulationForm = (values, { isNew = true } = {}) => {
  const errors = {}
  const title = values.title.trim()

  if (isNew && !values.learningModule) errors.learningModule = 'Choose a learning module'
  if (title.length < L.titleMin || title.length > L.titleMax) {
    errors.title = `Title must be ${L.titleMin}–${L.titleMax} characters`
  }
  if (values.description.trim().length > L.descriptionMax) {
    errors.description = `Description must be at most ${L.descriptionMax} characters`
  }

  const maxRuns = Number(values.maxRuns)
  if (!Number.isInteger(maxRuns) || maxRuns < 1 || maxRuns > L.maxRunsMax) {
    errors.maxRuns = `Maximum runs must be 1–${L.maxRunsMax}`
  }

  return errors
}

export const buildSimulationPayload = (values, { isNew = true } = {}) => ({
  ...(isNew ? { learningModule: values.learningModule } : {}),
  title: values.title.trim(),
  description: values.description.trim() || null,
  maxRuns: Number(values.maxRuns),
})
