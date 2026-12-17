export function Logo({ className = '', inverted = false }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill={inverted ? '#ffffff' : '#1d4ed8'} />
        <path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill={inverted ? '#1d4ed8' : '#ffffff'} />
      </svg>
      <span className={`text-xl font-bold tracking-tight ${inverted ? 'text-white' : 'text-brand-900'}`}>
        ResQ<span className={inverted ? 'text-alert-100' : 'text-alert-600'}>Learn</span>
      </span>
    </span>
  )
}
