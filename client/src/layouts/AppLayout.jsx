import { useRef, useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { MobileNavDrawer } from '../components/layout/MobileNavDrawer'
import { NavList } from '../components/layout/NavList'
import { navGroups } from '../components/layout/navigation'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { Logo } from '../components/ui/Logo'
import { ROLE_LABELS } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { SiteFooter } from '../features/privacy/components/SiteFooter'
import { EmailVerificationBanner } from '../features/account/EmailVerificationBanner'
import { OfflineBanner } from '../features/offline/OfflineBanner'
import { InstallAppButton } from '../features/offline/InstallAppButton'
import { useI18n } from '../i18n/useI18n'

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?'

/** The signed-in person: initials, name and role, linking to their profile. */
function UserChip({ user, t, compact = false }) {
  return (
    <Link
      to="/profile"
      aria-label={t('nav.yourProfile')}
      className="flex min-h-11 min-w-0 items-center gap-3 rounded-xl p-1.5 pr-3 transition-colors hover:bg-slate-100"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-alert-100 text-sm font-black text-alert-800 ring-2 ring-white">
        {initials(user.name)}
      </span>
      {!compact && (
        <span className="min-w-0 text-left">
          <span className="block truncate text-sm font-extrabold text-slate-900">{user.name}</span>
          <span className="block truncate text-xs font-semibold text-slate-500">{ROLE_LABELS[user.role] ?? user.role}</span>
        </span>
      )}
    </Link>
  )
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuBtnRef = useRef(null)
  const groups = navGroups(user.role, t)

  const handleLogout = async () => {
    setIsLoggingOut(true)
    // The protected route sends the user to /login once the session is cleared.
    await logout().catch(() => {})
  }

  const logoutButton = (
    <Button
      variant="ghost"
      icon="logOut"
      onClick={handleLogout}
      isLoading={isLoggingOut}
      loadingText={t('common.loggingOut')}
      className="w-full justify-start"
    >
      {t('common.logOut')}
    </Button>
  )

  return (
    <div className="min-h-svh lg:pl-72">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:font-bold focus:shadow-lg"
      >
        Skip to content
      </a>

      {/* Sidebar (large screens) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-slate-200/80 bg-white lg:flex">
        <div className="px-6 pt-6 pb-4">
          <Link to="/dashboard" aria-label={t('nav.home_link')} className="inline-flex rounded-xl">
            <Logo />
          </Link>
        </div>
        <nav aria-label={t('nav.main')} className="flex-1 overflow-y-auto px-4 py-3">
          <NavList groups={groups} />
        </nav>
        <div className="space-y-1 border-t border-slate-200/80 p-4">
          <UserChip user={user} t={t} />
          {logoutButton}
        </div>
      </aside>

      <div className="flex min-h-svh flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-slate-50/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-10">
            <div className="flex items-center gap-2 lg:hidden">
              <button
                ref={menuBtnRef}
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-200/60"
              >
                <Icon name="menu" className="size-6" />
              </button>
              <Link to="/dashboard" aria-label={t('nav.home_link')} className="rounded-xl">
                <Logo className="hidden min-[380px]:inline-flex" />
                <Logo compact className="min-[380px]:hidden" />
              </Link>
            </div>
            <p className="hidden text-sm font-bold text-slate-500 lg:block">
              {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <div className="flex items-center gap-2">
              <InstallAppButton />
              <div className="lg:hidden">
                <UserChip user={user} t={t} compact />
              </div>
            </div>
          </div>
        </header>

        <OfflineBanner />
        <EmailVerificationBanner />
        <MobileNavDrawer
          open={menuOpen}
          groups={groups}
          onClose={() => setMenuOpen(false)}
          returnFocusTo={menuBtnRef}
          footer={
            <div className="space-y-1">
              <UserChip user={user} t={t} />
              {logoutButton}
            </div>
          }
        />

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 focus:outline-none sm:px-6 sm:py-9 lg:px-10">
          <Outlet />
        </main>
        <SiteFooter />
      </div>
    </div>
  )
}
