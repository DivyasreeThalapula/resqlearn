import { Link } from 'react-router-dom'

/** Shown on every page, so the privacy notice is always one click away. */
export function SiteFooter({ className = '' }) {
  return (
    <footer className={`border-t border-slate-200 py-6 text-sm text-slate-500 ${className}`}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6">
        <p>© {new Date().getFullYear()} ResQLearn</p>
        <Link to="/privacy" className="font-semibold text-brand-600 hover:text-brand-700">
          Privacy notice
        </Link>
      </div>
    </footer>
  )
}
