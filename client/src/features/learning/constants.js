// Must match server/src/modules/learning/learning.constants.js. To add a
// category, add it on the server and here (value, label and icon).
export const CATEGORIES = [
  { value: 'earthquake', label: 'Earthquake', icon: '🌍', iconName: 'earthquake', tone: 'brand' },
  { value: 'flood', label: 'Flood', icon: '💧', iconName: 'flood', tone: 'sky' },
  { value: 'cyclone', label: 'Cyclone', icon: '🌀', iconName: 'cyclone', tone: 'sky' },
  { value: 'fire', label: 'Fire', icon: '🔥', iconName: 'fire', tone: 'amber' },
  { value: 'landslide', label: 'Landslide', icon: '⛰️', iconName: 'landslide', tone: 'brand' },
  { value: 'tsunami', label: 'Tsunami', icon: '🌊', iconName: 'tsunami', tone: 'sky' },
  { value: 'drought', label: 'Drought', icon: '🏜️', iconName: 'drought', tone: 'amber' },
  { value: 'heatwave', label: 'Heatwave', icon: '🌡️', iconName: 'heatwave', tone: 'amber' },
  { value: 'lightning', label: 'Lightning', icon: '⚡', iconName: 'lightning', tone: 'amber' },
  { value: 'industrial_accident', label: 'Industrial accident', icon: '🏭', iconName: 'industrial', tone: 'slate' },
  { value: 'biological_hazard', label: 'Biological hazard', icon: '🦠', iconName: 'biological', tone: 'emerald' },
  { value: 'other', label: 'Other', icon: '📘', iconName: 'book', tone: 'slate' },
]

/** Colours for each hazard tone: a soft background, the icon colour and a badge style. */
export const HAZARD_TONES = {
  brand: { bg: 'bg-brand-100', soft: 'bg-brand-50', icon: 'text-brand-700', ring: 'ring-brand-600/20', text: 'text-brand-800', deco: 'bg-brand-200/70' },
  sky: { bg: 'bg-sky-100', soft: 'bg-sky-50', icon: 'text-sky-700', ring: 'ring-sky-600/20', text: 'text-sky-800', deco: 'bg-sky-200/70' },
  amber: { bg: 'bg-alert-100', soft: 'bg-alert-50', icon: 'text-alert-700', ring: 'ring-alert-600/25', text: 'text-alert-800', deco: 'bg-alert-200/70' },
  emerald: { bg: 'bg-emerald-100', soft: 'bg-emerald-50', icon: 'text-emerald-700', ring: 'ring-emerald-600/20', text: 'text-emerald-800', deco: 'bg-emerald-200/70' },
  slate: { bg: 'bg-slate-200/70', soft: 'bg-slate-100', icon: 'text-slate-700', ring: 'ring-slate-500/20', text: 'text-slate-800', deco: 'bg-slate-300/60' },
}

/** The category's icon name and tone colours (falls back to "other"). */
export const hazardStyle = (category) => {
  const item = CATEGORY_BY_VALUE[category] ?? CATEGORY_BY_VALUE.other
  return { ...item, colors: HAZARD_TONES[item.tone] ?? HAZARD_TONES.slate }
}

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
