import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

/** Shown instead of a page the user's role can't open. The API refuses these requests anyway. */
export function AccessDenied() {
  useDocumentTitle('No access')
  return (
    <section className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <h1 className="text-2xl font-bold text-slate-900">You don't have access to this page</h1>
      <p className="mt-2 text-slate-600">
        This page is only for administrators. If you think you should have access, ask your institution's administrator.
      </p>
      <Link
        to="/dashboard"
        className="mt-6 inline-flex rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
      >
        Go to home
      </Link>
    </section>
  )
}
