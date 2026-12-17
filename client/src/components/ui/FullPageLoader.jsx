import { Spinner } from './Spinner'

export function FullPageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex min-h-svh items-center justify-center" role="status">
      <div className="flex items-center gap-3 text-slate-600">
        <Spinner className="size-6 text-brand-600" />
        <span className="text-sm font-medium">{label}</span>
      </div>
    </div>
  )
}
