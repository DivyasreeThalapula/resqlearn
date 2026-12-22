/** The ResQLearn mark (a cross in a rounded shield-square) and wordmark. */
export function Logo({ className = '', inverted = false, compact = false }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="9" className={inverted ? 'fill-white' : 'fill-brand-600'} />
        <path d="M13.2 7.5h5.6v5.7h5.7v5.6h-5.7v5.7h-5.6v-5.7H7.5v-5.6h5.7z" className={inverted ? 'fill-brand-700' : 'fill-white'} />
        <circle cx="25.5" cy="6.5" r="3" className="fill-alert-400" />
      </svg>
      {!compact && (
        <span className={`text-xl font-black tracking-tight ${inverted ? 'text-white' : 'text-slate-900'}`}>
          ResQ<span className={inverted ? 'text-alert-200' : 'text-brand-600'}>Learn</span>
        </span>
      )}
    </span>
  )
}
