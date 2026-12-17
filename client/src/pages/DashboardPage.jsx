import { ROLE_LABELS } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

// Placeholder until the real dashboard is built in a later phase.
export function DashboardPage() {
  useDocumentTitle('Dashboard')
  const { user } = useAuth()
  const firstName = user.name.split(' ')[0]

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <p className="text-sm font-semibold tracking-wide text-alert-600 uppercase">Learn. Prepare. Respond.</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Welcome, {firstName}!</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        You're signed in as a{' '}
        <span className="font-semibold text-slate-900">{ROLE_LABELS[user.role] ?? user.role}</span>. Your
        learning modules, quizzes and emergency simulations will appear here soon.
      </p>
    </section>
  )
}
