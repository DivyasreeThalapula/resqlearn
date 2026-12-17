import { compactErrors } from '../auth/validation'
import { QUIZ_LIMITS as L } from './constants'

// Mirrors the server rules for instant feedback; the server checks everything again.

const lengthError = (value, min, max, label) => {
  const length = value.trim().length
  if (length < min) return `${label} must be at least ${min} characters`
  if (length > max) return `${label} must be at most ${max} characters`
  return null
}

const wholeNumberError = (value, min, max, label, { optional = false } = {}) => {
  if (optional && value === '') return null
  const number = Number(value)
  if (value === '' || !Number.isInteger(number) || number < min || number > max) {
    return `${label} must be a whole number from ${min} to ${max}`
  }
  return null
}

export const validateQuiz = (values, { needsModule }) =>
  compactErrors({
    learningModule: needsModule && !values.learningModule ? 'Choose a learning module' : null,
    title: lengthError(values.title, L.titleMin, L.titleMax, 'Title'),
    description: values.description.trim().length > L.descriptionMax ? `Description must be at most ${L.descriptionMax} characters` : null,
    timeLimitMinutes: wholeNumberError(values.timeLimitMinutes, 1, L.timeLimitMax, 'Time limit', { optional: true }),
    passingScore: wholeNumberError(values.passingScore, 1, 100, 'Passing score'),
    maxAttempts: wholeNumberError(values.maxAttempts, 1, L.maxAttemptsMax, 'Maximum attempts'),
  })

export const validateQuestion = (values) => {
  const options = values.options.map((o) => o.trim())
  const errors = {
    text: lengthError(values.text, L.questionMin, L.questionMax, 'Question'),
    explanation: lengthError(values.explanation, L.explanationMin, L.explanationMax, 'Explanation'),
    marks: wholeNumberError(values.marks, 1, L.marksMax, 'Marks'),
    correctOptionIndex: values.correctOptionIndex === null ? 'Choose the correct answer' : null,
  }
  options.forEach((option, i) => {
    if (!option) errors[`options.${i}`] = 'Enter this option'
    else if (option.length > L.optionMax) errors[`options.${i}`] = `At most ${L.optionMax} characters`
  })
  const lower = options.map((o) => o.toLowerCase()).filter(Boolean)
  if (new Set(lower).size !== lower.length) errors.options = 'Options must all be different'
  return compactErrors(errors)
}
