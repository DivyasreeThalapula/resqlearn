import { Icon } from '../../components/ui/Icon'
import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

/** Shown instead of a page the user's role can't open. The API refuses these requests anyway. */
export function AccessDenied() {
  useDocumentTitle('No access')
  return (
    <section className="mx-auto max-w-lg rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
      <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-alert-50 text-alert-700">
        <Icon name="lock" className="size-7" />
      </span>
      <h1 className="text-2xl font-black text-slate-900">You don't have access to this page</h1>
      <p className="mt-2 text-slate-600">
        This page is only for administrators. If you think you should have access, ask your institution's administrator.
      </p>
      <Link
        to="/dashboard"
        className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700"
      >
        Go to home
      </Link>
    </section>
  )
}
