import { Illustration } from './Illustration'

/**
 * A friendly "nothing here yet" panel with an illustration. `message` (or
 * `description`, accepted too) explains why, and `action` offers a next step.
 */
export function EmptyState({ title, message, description, action, illustration = 'empty', compact = false }) {
  const text = message ?? description
  return (
    <div
      className={`animate-fade-in flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white/60 text-center ${
        compact ? 'px-5 py-6' : 'px-6 py-10'
      }`}
    >
      {!compact && <Illustration name={illustration} className="h-24 w-32" />}
      <p className={`${compact ? '' : 'mt-3'} font-extrabold text-slate-900`}>{title}</p>
      {text && <p className="mt-1 max-w-md text-sm text-slate-600">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
