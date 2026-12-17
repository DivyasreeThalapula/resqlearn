export function ProgressBar({ value, label = 'Progress' }) {
  const percent = Math.max(0, Math.min(100, Math.round(value ?? 0)))
  return (
    <div>
      <div className="flex items-center justify-between text-xs font-medium text-slate-600">
        <span>{label}</span>
        <span>{percent}%</span>
      </div>
      <div
        className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className={`h-full rounded-full ${percent === 100 ? 'bg-emerald-500' : 'bg-brand-600'}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
