export const OPTION_LETTERS = ['A', 'B', 'C', 'D']

export const QUIZ_LIMITS = {
  titleMin: 3,
  titleMax: 150,
  descriptionMax: 2000,
  questionMin: 5,
  questionMax: 1000,
  optionMax: 300,
  explanationMin: 3,
  explanationMax: 2000,
  marksMax: 100,
  timeLimitMax: 300,
  maxAttemptsMax: 20,
}

export const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '–'

/** 125 seconds → "2:05". */
export const formatCountdown = (ms) => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = String(total % 60).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}
