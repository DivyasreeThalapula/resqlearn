import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Logo } from '../components/ui/Logo'
import { ROLE_LABELS, ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { SiteFooter } from '../features/privacy/components/SiteFooter'

const navItems = (role) => [
  { to: '/dashboard', label: role === ROLES.SUPER_ADMIN ? 'Institutions' : role === ROLES.INSTITUTION_ADMIN ? 'My institution' : 'Home' },
  ...(role === ROLES.STUDENT || role === ROLES.TEACHER
    ? [
        { to: '/learner-home', label: 'Learner home' },
        { to: '/assignments', label: 'Assignments' },
        { to: '/certificates', label: 'Certificates' },
      ]
    : []),
  { to: '/learn', label: 'Learn' },
  { to: '/quizzes', label: 'Quizzes' },
  { to: '/simulations', label: 'Simulations' },
  ...(role === ROLES.INSTITUTION_ADMIN ? [{ to: '/assignments', label: 'Assignments' }] : []),
  ...(role === ROLES.SUPER_ADMIN || role === ROLES.INSTITUTION_ADMIN
    ? [
        { to: '/manage/modules', label: 'Manage modules' },
        { to: '/manage/quizzes', label: 'Manage quizzes' },
        { to: '/manage/simulations', label: 'Manage simulations' },
        { to: '/manage/review', label: 'Review queue' },
      ]
    : []),
  { to: '/profile', label: 'Profile' },
]

export function AppLayout() {
  const { user, logout } = useAuth()
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const handleLogout = async () => {
    setIsLoggingOut(true)
    // The protected route sends the user to /login once the session is cleared.
    await logout().catch(() => {})
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <Link to="/dashboard" aria-label="ResQLearn home">
            <Logo />
          </Link>
          <div className="flex items-center gap-4">
            <Link to="/profile" className="hidden rounded-md text-right hover:opacity-80 sm:block" aria-label="Your profile">
              <p className="text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">{ROLE_LABELS[user.role] ?? user.role}</p>
            </Link>
            <Button variant="secondary" onClick={handleLogout} isLoading={isLoggingOut} loadingText="Logging out…">
              Log out
            </Button>
          </div>
        </div>
      </header>
      <nav aria-label="Main" className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-6">
          {navItems(user.role).map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/dashboard'}
              className={({ isActive }) =>
                `-mb-px border-b-2 px-3 py-3 text-sm font-semibold whitespace-nowrap ${
                  isActive ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <Outlet />
      </main>
      <SiteFooter className="bg-white" />
    </div>
  )
}
