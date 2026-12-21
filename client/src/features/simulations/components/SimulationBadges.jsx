import { Badge } from '../../../components/ui/Badge'
import { OUTCOME_LABELS, SAFETY_RATING_LABELS } from '../constants'

const RATING_STYLES = {
  safe: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  partial: 'bg-alert-50 text-alert-700 ring-alert-600/20',
  unsafe: 'bg-red-50 text-red-700 ring-red-600/20',
}

export function OutcomeBadge({ outcome }) {
  if (!outcome) return null
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${
        RATING_STYLES[outcome] ?? 'bg-slate-100 text-slate-600 ring-slate-500/20'
      }`}
    >
      {OUTCOME_LABELS[outcome] ?? outcome}
    </span>
  )
}

export function SafetyRatingBadge({ rating }) {
  if (!rating) return null
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${
        RATING_STYLES[rating] ?? 'bg-slate-100 text-slate-600 ring-slate-500/20'
      }`}
    >
      {SAFETY_RATING_LABELS[rating] ?? rating}
    </span>
  )
}

const RUN_STATUS_LABELS = {
  in_progress: 'In progress',
  completed: 'Completed',
}

export function RunStatusBadge({ status }) {
  return <Badge tone={status === 'in_progress' ? 'blue' : 'green'}>{RUN_STATUS_LABELS[status] ?? status}</Badge>
}
