import { Badge } from '../../../components/ui/Badge'
import { CATEGORY_BY_VALUE, DIFFICULTIES, labelOf } from '../constants'

export function CategoryBadge({ category }) {
  const item = CATEGORY_BY_VALUE[category]
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-alert-50 px-2 py-0.5 text-xs font-medium text-alert-700 ring-1 ring-alert-600/20 ring-inset">
      <span aria-hidden="true">{item?.icon ?? '📘'}</span>
      {item?.label ?? category}
    </span>
  )
}

export function DifficultyBadge({ difficulty }) {
  return <Badge tone="blue">{labelOf(DIFFICULTIES, difficulty)}</Badge>
}

export function ModuleStatusBadge({ status }) {
  return <Badge tone={status === 'published' ? 'green' : 'gray'}>{status === 'published' ? 'Published' : 'Draft'}</Badge>
}

export function ScopeBadge({ scope }) {
  return <Badge tone="gray">{scope === 'global' ? 'Global' : 'Institution'}</Badge>
}
