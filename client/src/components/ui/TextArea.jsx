import { useId } from 'react'

export function TextArea({ label, error, hint, id, rows = 4, ...props }) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const messageId = `${fieldId}-message`
  return (
    <div>
      <label htmlFor={fieldId} className="block text-sm font-bold text-slate-800">
        {label}
      </label>
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={`mt-1.5 block w-full rounded-xl border bg-white px-3.5 py-2.5 text-[0.95rem] text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:ring-4 focus:outline-none ${
          error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-300 hover:border-slate-400 focus:border-brand-500 focus:ring-brand-500/20'
        }`}
        {...props}
      />
      {(error || hint) && (
        <p id={messageId} className={`mt-1.5 text-sm ${error ? 'font-semibold text-red-700' : 'text-slate-600'}`}>
          {error || hint}
        </p>
      )}
    </div>
  )
}
