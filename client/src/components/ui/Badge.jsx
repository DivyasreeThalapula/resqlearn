const TONES = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  gray: 'bg-slate-100 text-slate-700 ring-slate-500/15',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  brand: 'bg-brand-50 text-brand-700 ring-brand-600/20',
  amber: 'bg-alert-50 text-alert-700 ring-alert-600/25',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
}

const DOTS = {
  green: 'bg-emerald-500',
  gray: 'bg-slate-400',
  blue: 'bg-sky-500',
  brand: 'bg-brand-500',
  amber: 'bg-alert-500',
  red: 'bg-red-500',
}

/** A small rounded label. `dot` adds a coloured status dot. */
export function Badge({ tone = 'gray', dot = false, children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${TONES[tone] ?? TONES.gray} ${className}`}
    >
      {dot && <span className={`size-1.5 rounded-full ${DOTS[tone] ?? DOTS.gray}`} aria-hidden="true" />}
      {children}
    </span>
  )
}

export function StatusBadge({ isActive }) {
  return (
    <Badge tone={isActive ? 'green' : 'gray'} dot>
      {isActive ? 'Active' : 'Inactive'}
    </Badge>
  )
}
