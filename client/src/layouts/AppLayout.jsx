import { useRef, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { MobileNavDrawer } from '../components/layout/MobileNavDrawer'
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
  ...(role === ROLES.SUPER_ADMIN || role === ROLES.INSTITUTION_ADMIN
    ? [
        { to: '/manage/modules', label: 'Manage modules' },
        { to: '/manage/quizzes', label: 'Manage quizzes' },
        { to: '/manage/simulations', label: 'Manage simulations' },
        ...(role === ROLES.INSTITUTION_ADMIN
          ? [{ to: '/assignments', label: 'Assignments' }]
          : []),
        { to: '/manage/review', label: 'Review queue' },
      ]
    : []),
  { to: '/profile', label: 'Profile' },
]

export function AppLayout() {
  const { user, logout } = useAuth()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuBtnRef = useRef(null)
  const items = navItems(user.role)

  const handleLogout = async () => {
    setIsLoggingOut(true)
    // The protected route sends the user to /login once the session is cleared.
    await logout().catch(() => {})
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2">
            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 md:hidden"
            >
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <Link to="/dashboard" aria-label="ResQLearn home">
              <Logo />
            </Link>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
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
      <nav aria-label="Main" className="hidden border-b border-slate-200 bg-white md:block">
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-6">
          {items.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/dashboard'}
              className={({ isActive }) =>
                `-mb-px inline-flex min-h-11 items-center border-b-2 px-3 py-3 text-sm font-semibold whitespace-nowrap ${
                  isActive ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
      <MobileNavDrawer open={menuOpen} items={items} onClose={() => setMenuOpen(false)} returnFocusTo={menuBtnRef} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>
      <SiteFooter className="bg-white" />
    </div>
  )
}
