import { useId, useState } from 'react'

/** A labelled input with an error message wired up for screen readers. */
export function TextField({ label, error, hint, type = 'text', id, ...props }) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const messageId = `${inputId}-message`
  const [showPassword, setShowPassword] = useState(false)
  const isPassword = type === 'password'

  return (
    <div>
      <label htmlFor={inputId} className="block text-sm font-bold text-slate-800">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={inputId}
          type={isPassword && showPassword ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={`block min-h-11 w-full rounded-xl border bg-white px-3.5 py-2.5 text-[0.95rem] text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:ring-4 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 ${
            isPassword ? 'pr-16' : ''
          } ${
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
              : 'border-slate-300 hover:border-slate-400 focus:border-brand-500 focus:ring-brand-500/20'
          }`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((shown) => !shown)}
            className="absolute inset-y-0 right-0 inline-flex min-h-11 min-w-11 items-center justify-center rounded-r-xl px-3 text-xs font-bold text-brand-700 hover:text-brand-800"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {(error || hint) && (
        <p
          id={messageId}
          role={error ? 'alert' : undefined}
          aria-live={error ? 'polite' : undefined}
          className={`mt-1.5 text-sm ${error ? 'font-semibold text-red-700' : 'text-slate-600'}`}
        >
          {error || hint}
        </p>
      )}
    </div>
  )
}
