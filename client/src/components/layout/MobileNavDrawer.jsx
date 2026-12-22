import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'

export function MobileNavDrawer({ open, items, onClose, returnFocusTo }) {
  const closeBtnRef = useRef(null)

  useEffect(() => {
    if (!open) return
    closeBtnRef.current?.focus()
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose()
        returnFocusTo?.current?.focus?.()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose, returnFocusTo])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
      <div className="fixed inset-0 bg-slate-900/50" onClick={onClose} aria-hidden="true" />
      <nav aria-label="Mobile" className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white p-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <span className="text-sm font-semibold text-slate-900">Menu</span>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => {
              onClose()
              returnFocusTo?.current?.focus?.()
            }}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Close
          </button>
        </div>
        <ul className="mt-3 space-y-1 overflow-y-auto">
          {items.map(({ to, label }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/dashboard'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold ${
                    isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
