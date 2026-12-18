import { useRouteError } from 'react-router-dom'
import { Logo } from '../../components/ui/Logo'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { describeRouteError } from './describeRouteError'

/** What the user sees when a page crashes. Kept free of app state so it can't crash itself. */
export function RouteErrorView({ error, isDev = false }) {
  const { kind, title, message, detail } = describeRouteError(error, { isDev })
  useDocumentTitle(title)

  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <Logo />
      <h1 className="mt-8 text-3xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 max-w-md text-slate-600">{message}</p>
      {detail && (
        <p className="mt-4 max-w-xl rounded-lg bg-slate-100 px-4 py-2 font-mono text-xs break-all text-slate-700">
          {detail}
        </p>
      )}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {kind !== 'notFound' && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            Reload
          </button>
        )}
        {/* A full page load (not a router link) so the app restarts from a clean state. */}
        <a
          href="/dashboard"
          className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          Go to home
        </a>
      </div>
    </main>
  )
}

/** The router's errorElement. */
export function RouteErrorPage() {
  const error = useRouteError()
  return <RouteErrorView error={error} isDev={import.meta.env.DEV} />
}
