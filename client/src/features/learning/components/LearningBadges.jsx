import { Badge } from '../../../components/ui/Badge'
import { Icon } from '../../../components/ui/Icon'
import { DIFFICULTIES, hazardStyle, labelOf } from '../constants'

export function CategoryBadge({ category }) {
  const { iconName, label, colors } = hazardStyle(category)
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${colors.soft} ${colors.text} ${colors.ring}`}
    >
      <Icon name={iconName} className="size-3.5" />
      {label ?? category}
    </span>
  )
}

const DIFFICULTY_DOTS = { beginner: 1, intermediate: 2, advanced: 3 }

export function DifficultyBadge({ difficulty }) {
  const level = DIFFICULTY_DOTS[difficulty] ?? 1
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700 ring-1 ring-slate-500/15 ring-inset">
      <span className="flex gap-0.5" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`size-1.5 rounded-full ${n <= level ? 'bg-brand-500' : 'bg-slate-300'}`} />
        ))}
      </span>
      {labelOf(DIFFICULTIES, difficulty)}
    </span>
  )
}

const STATUS_STYLES = {
  published: { tone: 'green', label: 'Published' },
  in_review: { tone: 'blue', label: 'In review' },
  draft: { tone: 'gray', label: 'Draft' },
}

export function ModuleStatusBadge({ status }) {
  const item = STATUS_STYLES[status] ?? STATUS_STYLES.draft
  return (
    <Badge tone={item.tone} dot>
      {item.label}
    </Badge>
  )
}

export function ScopeBadge({ scope }) {
  return <Badge tone={scope === 'global' ? 'brand' : 'gray'}>{scope === 'global' ? 'Global' : 'Institution'}</Badge>
}
