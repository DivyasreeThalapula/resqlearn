/**
 * A labelled progress bar. Turns sage green at 100%. `size="sm"` for compact
 * cards; `showLabel={false}` keeps the label for screen readers only.
 */
export function ProgressBar({ value, label = 'Progress', size = 'md', showLabel = true }) {
  const percent = Math.max(0, Math.min(100, Math.round(value ?? 0)))
  const done = percent === 100
  return (
    <div>
      {showLabel && (
        <div className="flex items-center justify-between gap-3 text-xs font-bold text-slate-600">
          <span>{label}</span>
          <span className={done ? 'text-emerald-700' : 'text-slate-700'}>{done ? 'Complete' : `${percent}%`}</span>
        </div>
      )}
      <div
        className={`${showLabel ? 'mt-1.5' : ''} overflow-hidden rounded-full bg-slate-200/80 ${size === 'sm' ? 'h-1.5' : 'h-2.5'}`}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out ${done ? 'bg-emerald-500' : 'bg-brand-500'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

/** A round progress indicator with the percentage in the middle. */
export function ProgressRing({ value, size = 64, stroke = 7, label = 'Progress', tone = 'brand' }) {
  const percent = Math.max(0, Math.min(100, Math.round(value ?? 0)))
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const color = percent === 100 ? 'stroke-emerald-500' : tone === 'amber' ? 'stroke-alert-400' : tone === 'sky' ? 'stroke-sky-500' : 'stroke-brand-500'
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-slate-200/80" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - percent / 100)}
          className={`${color} transition-[stroke-dashoffset] duration-700 ease-out`}
        />
      </svg>
      <span className={`font-black text-slate-800 tabular-nums ${size >= 90 ? 'text-2xl' : size >= 64 ? 'text-base' : 'text-sm'}`}>{percent}%</span>
    </div>
  )
}
