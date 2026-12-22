import { useEffect, useRef } from 'react'
import { Icon } from '../ui/Icon'
import { Logo } from '../ui/Logo'
import { NavList } from './NavList'

/**
 * The navigation on small screens: a panel that slides in from the left.
 * Escape or the backdrop closes it and focus returns to the menu button.
 * Takes `groups` (as from navGroups) or a flat list of `items`.
 */
export function MobileNavDrawer({ open, items, groups, onClose, returnFocusTo, footer }) {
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
  const navGroups = groups ?? [{ id: 'main', label: 'Menu', items: items ?? [] }]

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
      <div className="animate-fade-in fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <nav
        aria-label="Mobile"
        className="animate-rise-in relative z-10 flex h-full w-80 max-w-[86vw] flex-col bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <Logo />
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => {
              onClose()
              returnFocusTo?.current?.focus?.()
            }}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
            aria-label="Close menu"
          >
            <Icon name="x" className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-5">
          <NavList groups={navGroups} onNavigate={onClose} />
        </div>
        {footer && <div className="border-t border-slate-200 p-3">{footer}</div>}
      </nav>
    </div>
  )
}
