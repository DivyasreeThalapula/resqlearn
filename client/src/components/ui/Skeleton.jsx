/** A soft placeholder block shown while content loads. */
export function Skeleton({ className = 'h-4 w-full' }) {
  return <div className={`animate-shimmer rounded-lg bg-slate-200/70 ${className}`} aria-hidden="true" />
}

/** Placeholder cards for a grid that is loading. Announces itself once. */
export function SkeletonCards({ count = 3, label = 'Loading…', className = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3' }) {
  return (
    <div className={className} role="status" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <Skeleton className="h-32 w-full rounded-none" />
          <div className="space-y-3 p-5">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      ))}
    </div>
  )
}
