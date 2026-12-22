import { useRef, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { MobileNavDrawer } from '../components/layout/MobileNavDrawer'
import { Button } from '../components/ui/Button'
import { Logo } from '../components/ui/Logo'
import { ROLE_LABELS, ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { SiteFooter } from '../features/privacy/components/SiteFooter'
import { EmailVerificationBanner } from '../features/account/EmailVerificationBanner'
import { OfflineBanner } from '../features/offline/OfflineBanner'
import { InstallAppButton } from '../features/offline/InstallAppButton'
import { useI18n } from '../i18n/useI18n'

const navItems = (role, t) => [
  { to: '/dashboard', label: role === ROLES.SUPER_ADMIN ? t('nav.institutions') : role === ROLES.INSTITUTION_ADMIN ? t('nav.myInstitution') : t('nav.home') },
  ...(role === ROLES.STUDENT || role === ROLES.TEACHER
    ? [
        { to: '/learner-home', label: t('nav.learnerHome') },
        { to: '/assignments', label: t('nav.assignments') },
        { to: '/certificates', label: t('nav.certificates') },
      ]
    : []),
  { to: '/learn', label: t('nav.learn') },
  { to: '/quizzes', label: t('nav.quizzes') },
  { to: '/simulations', label: t('nav.simulations') },
  ...(role === ROLES.SUPER_ADMIN || role === ROLES.INSTITUTION_ADMIN
    ? [
        { to: '/manage/modules', label: t('nav.manageModules') },
        { to: '/manage/quizzes', label: t('nav.manageQuizzes') },
        { to: '/manage/simulations', label: t('nav.manageSimulations') },
        ...(role === ROLES.INSTITUTION_ADMIN
          ? [{ to: '/assignments', label: t('nav.assignments') }]
          : []),
        { to: '/manage/review', label: t('nav.reviewQueue') },
      ]
    : []),
  { to: '/profile', label: t('nav.profile') },
]

export function AppLayout() {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuBtnRef = useRef(null)
  const items = navItems(user.role, t)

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
              aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 md:hidden"
            >
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <Link to="/dashboard" aria-label={t('nav.home_link')}>
              <Logo />
            </Link>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <InstallAppButton />
            <Link to="/profile" className="hidden rounded-md text-right hover:opacity-80 sm:block" aria-label={t('nav.yourProfile')}>
              <p className="text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">{ROLE_LABELS[user.role] ?? user.role}</p>
            </Link>
            <Button variant="secondary" onClick={handleLogout} isLoading={isLoggingOut} loadingText={t('common.loggingOut')}>
              {t('common.logOut')}
            </Button>
          </div>
        </div>
      </header>
      <OfflineBanner />
      <EmailVerificationBanner />
      <nav aria-label={t('nav.main')} className="hidden border-b border-slate-200 bg-white md:block">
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
