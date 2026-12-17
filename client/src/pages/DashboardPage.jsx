import { ROLE_LABELS, ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { InstitutionAdminDashboard } from './InstitutionAdminDashboard'
import { SuperAdminDashboard } from './SuperAdminDashboard'

// Placeholder for teachers and students until learning features arrive.
function LearnerHome() {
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

/** Each role gets its own home screen. */
export function DashboardPage() {
  const { user } = useAuth()
  if (user.role === ROLES.SUPER_ADMIN) return <SuperAdminDashboard />
  if (user.role === ROLES.INSTITUTION_ADMIN) return <InstitutionAdminDashboard />
  return <LearnerHome />
}
