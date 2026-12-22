import { IconTile } from './Card'

/** A single number with a label, an optional icon and a short hint. */
export function StatCard({ label, value, hint, icon, tone = 'brand' }) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      {icon && <IconTile name={icon} tone={tone} />}
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-600">{label}</p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">{value ?? '–'}</p>
        {hint && <p className="mt-1 text-xs font-medium text-slate-500">{hint}</p>}
      </div>
    </div>
  )
}
