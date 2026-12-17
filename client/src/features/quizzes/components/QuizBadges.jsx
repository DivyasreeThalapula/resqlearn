import { Badge } from '../../../components/ui/Badge'

export function PassBadge({ passed }) {
  if (passed === null || passed === undefined) return null
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${
        passed ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' : 'bg-red-50 text-red-700 ring-red-600/20'
      }`}
    >
      {passed ? 'Passed' : 'Not passed'}
    </span>
  )
}

const ATTEMPT_LABELS = { in_progress: 'In progress', submitted: 'Submitted', expired: 'Time ran out' }

export function AttemptStatusBadge({ status }) {
  return <Badge tone={status === 'in_progress' ? 'blue' : 'gray'}>{ATTEMPT_LABELS[status] ?? status}</Badge>
}
