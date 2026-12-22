import { Button } from './Button'

export function Pagination({ pagination, onPageChange, itemLabel = 'items' }) {
  if (!pagination || pagination.total === 0) return null
  const { page, limit, total } = pagination
  const totalPages = pagination.totalPages ?? Math.max(1, Math.ceil(total / limit))
  const from = (page - 1) * limit + 1
  const to = Math.min(page * limit, total)

  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 pt-4" aria-label="Pagination">
      <p className="text-sm text-slate-600">
        Showing <span className="font-bold text-slate-800">{from}</span>–<span className="font-bold text-slate-800">{to}</span> of{' '}
        <span className="font-bold text-slate-800">{total}</span> {itemLabel}
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" icon="chevronLeft" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
            Previous
          </Button>
          <span className="px-1 text-sm font-bold text-slate-600 tabular-nums">
            {page} / {totalPages}
          </span>
          <Button variant="secondary" size="sm" iconRight="chevronRight" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages}>
            Next
          </Button>
        </div>
      )}
    </nav>
  )
}
