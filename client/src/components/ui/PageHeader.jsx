import { Link } from 'react-router-dom'
import { Icon } from './Icon'

/**
 * The top of a page: an optional "back" link, a small eyebrow label, the
 * title (the page's h1), a short description and actions on the right.
 */
export function PageHeader({ eyebrow, title, description, actions, back, icon, children }) {
  return (
    <header className="animate-rise-in space-y-3">
      {back && (
        <Link
          to={back.to}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg text-sm font-bold text-slate-600 hover:text-brand-700"
        >
          <Icon name="arrowLeft" className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          {icon && (
            <span className="hidden size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 sm:inline-flex">
              <Icon name={icon} className="size-6" />
            </span>
          )}
          <div className="min-w-0">
            {eyebrow && <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">{eyebrow}</p>}
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
            {description && <p className="mt-1.5 max-w-2xl text-slate-600">{description}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  )
}
