// Must match server/src/modules/learning/learning.constants.js. To add a
// category, add it on the server and here (value, label and icon).
export const CATEGORIES = [
  { value: 'earthquake', label: 'Earthquake', icon: '🌍' },
  { value: 'flood', label: 'Flood', icon: '💧' },
  { value: 'cyclone', label: 'Cyclone', icon: '🌀' },
  { value: 'fire', label: 'Fire', icon: '🔥' },
  { value: 'landslide', label: 'Landslide', icon: '⛰️' },
  { value: 'tsunami', label: 'Tsunami', icon: '🌊' },
  { value: 'drought', label: 'Drought', icon: '🏜️' },
  { value: 'heatwave', label: 'Heatwave', icon: '🌡️' },
  { value: 'lightning', label: 'Lightning', icon: '⚡' },
  { value: 'industrial_accident', label: 'Industrial accident', icon: '🏭' },
  { value: 'biological_hazard', label: 'Biological hazard', icon: '🦠' },
  { value: 'other', label: 'Other', icon: '📘' },
]

export const CATEGORY_BY_VALUE = Object.fromEntries(CATEGORIES.map((c) => [c.value, c]))

export const DIFFICULTIES = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
]

export const CONTENT_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'image', label: 'Image' },
  { value: 'video', label: 'Video' },
  { value: 'mixed', label: 'Text with image or video' },
]

export const LIMITS = {
  titleMin: 3,
  titleMax: 150,
  moduleDescriptionMin: 10,
  moduleDescriptionMax: 2000,
  lessonDescriptionMax: 500,
  lessonContentMax: 20000,
  objectiveMin: 3,
  objectiveMax: 200,
  objectivesMax: 10,
  moduleDurationMax: 600,
  lessonDurationMax: 240,
}

export const labelOf = (list, value) => list.find((item) => item.value === value)?.label ?? value

/** 45 → "45 min", 90 → "1 h 30 min". */
export const formatMinutes = (minutes) => {
  if (!minutes) return '–'
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}
