import { useId } from 'react'
import { Icon } from './Icon'

export function Select({ label, error, options, id, className = '', hideLabel = false, ...props }) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const messageId = `${selectId}-message`
  return (
    <div className={className}>
      <label htmlFor={selectId} className={hideLabel ? 'sr-only' : 'block text-sm font-bold text-slate-800'}>
        {label}
      </label>
      <div className={`relative ${hideLabel ? '' : 'mt-1.5'}`}>
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? messageId : undefined}
          className={`block min-h-11 w-full cursor-pointer appearance-none rounded-xl border bg-white py-2.5 pr-10 pl-3.5 text-[0.95rem] text-slate-900 shadow-xs transition-colors focus:ring-4 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 ${
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
              : 'border-slate-300 hover:border-slate-400 focus:border-brand-500 focus:ring-brand-500/20'
          }`}
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="chevronDown" className="pointer-events-none absolute top-1/2 right-3 size-4.5 -translate-y-1/2 text-slate-500" />
      </div>
      {error && (
        <p id={messageId} role="alert" aria-live="polite" className="mt-1.5 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
