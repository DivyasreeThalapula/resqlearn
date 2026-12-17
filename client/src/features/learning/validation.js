import { compactErrors } from '../auth/validation'
import { LIMITS } from './constants'
import { isSafeImageUrl, parseVideoUrl } from './media'

// Mirrors the server rules for instant feedback; the server checks everything again.

const lengthError = (value, min, max, label) => {
  const length = value.trim().length
  if (length < min) return `${label} must be at least ${min} characters`
  if (length > max) return `${label} must be at most ${max} characters`
  return null
}

const minutesError = (value, max) => {
  const number = Number(value)
  if (value === '' || !Number.isInteger(number) || number < 1 || number > max) {
    return `Enter a whole number of minutes between 1 and ${max}`
  }
  return null
}

export const objectivesFromText = (text) =>
  text
    .split('\n')
    .map((line) => line.trim().replace(/\s+/g, ' '))
    .filter(Boolean)

export const validateModule = (values, { needsInstitution }) => {
  const objectives = objectivesFromText(values.learningObjectives)
  let objectivesError = null
  if (objectives.length > LIMITS.objectivesMax) objectivesError = `Add at most ${LIMITS.objectivesMax} objectives`
  else if (objectives.some((o) => o.length < LIMITS.objectiveMin || o.length > LIMITS.objectiveMax)) {
    objectivesError = `Each objective must be ${LIMITS.objectiveMin}–${LIMITS.objectiveMax} characters`
  }

  return compactErrors({
    title: lengthError(values.title, LIMITS.titleMin, LIMITS.titleMax, 'Title'),
    description: lengthError(values.description, LIMITS.moduleDescriptionMin, LIMITS.moduleDescriptionMax, 'Description'),
    category: values.category ? null : 'Choose a disaster category',
    difficulty: values.difficulty ? null : 'Choose a difficulty',
    estimatedDuration: minutesError(values.estimatedDuration, LIMITS.moduleDurationMax),
    thumbnailUrl:
      values.thumbnailUrl.trim() && !isSafeImageUrl(values.thumbnailUrl.trim())
        ? 'Use an https:// image link from a public website'
        : null,
    learningObjectives: objectivesError,
    institution: needsInstitution && !values.institution ? 'Choose an institution' : null,
  })
}

export const validateLesson = (values) => {
  const has = (key) => values[key].trim() !== ''
  const type = values.contentType
  const errors = {
    title: lengthError(values.title, LIMITS.titleMin, LIMITS.titleMax, 'Title'),
    description:
      values.description.trim().length > LIMITS.lessonDescriptionMax
        ? `Description must be at most ${LIMITS.lessonDescriptionMax} characters`
        : null,
    contentType: type ? null : 'Choose a content type',
    estimatedDuration: minutesError(values.estimatedDuration, LIMITS.lessonDurationMax),
    content:
      values.content.length > LIMITS.lessonContentMax
        ? `Lesson text must be at most ${LIMITS.lessonContentMax} characters`
        : (type === 'text' || type === 'mixed') && !has('content')
          ? 'Add the lesson text'
          : null,
    imageUrl: has('imageUrl') && !isSafeImageUrl(values.imageUrl.trim()) ? 'Use an https:// image link from a public website' : null,
    videoUrl:
      has('videoUrl') && !parseVideoUrl(values.videoUrl.trim())
        ? 'Use a YouTube or Vimeo link, or an https:// .mp4, .webm or .ogg file'
        : null,
  }
  if (type === 'image' && !has('imageUrl')) errors.imageUrl = 'Add an image URL'
  if (type === 'video' && !has('videoUrl')) errors.videoUrl = 'Add a video URL'
  if (type === 'mixed' && !has('imageUrl') && !has('videoUrl')) {
    errors.imageUrl = errors.imageUrl ?? 'Add an image or a video as well as text'
  }
  return compactErrors(errors)
}
