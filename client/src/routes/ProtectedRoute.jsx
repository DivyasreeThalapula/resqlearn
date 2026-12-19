import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { SessionErrorScreen } from '../features/auth/components/SessionErrorScreen'
import { useAuth } from '../features/auth/useAuth'
import { AccessDenied } from '../features/errors/AccessDenied'
import { GuardianConsentPending } from '../features/privacy/components/GuardianConsentPending'
import { isWaitingForGuardianConsent, mustAcceptNotice } from '../features/privacy/noticeStatus'

/**
 * Only renders its child routes for logged-in users. Pass `roles` to restrict
 * further, e.g. <ProtectedRoute roles={[ROLES.TEACHER]} />.
 * This only controls what is shown: the API enforces every permission itself.
 */
export function ProtectedRoute({ roles }) {
  const { status, user, retrySession } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <FullPageLoader label="Checking your session…" />
  if (status === 'error') return <SessionErrorScreen onRetry={retrySession} />

  if (status === 'unauthenticated') {
    // Remember where the user was going (including ?query and #hash) to return there after login.
    const from = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/login" replace state={{ from }} />
  }

  // An administrator set this password: the user must choose their own first.
  if (user.mustChangePassword && location.pathname !== '/change-password') {
    const from = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/change-password" replace state={{ from }} />
  }

  // A student whose school must first record a parent's or guardian's consent.
  if (isWaitingForGuardianConsent(user) && location.pathname !== '/change-password') return <GuardianConsentPending />

  // The current privacy notice must be read and accepted once per version.
  if (!user.mustChangePassword && mustAcceptNotice(user) && location.pathname !== '/privacy/accept') {
    const from = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/privacy/accept" replace state={{ from }} />
  }

  // Explain instead of silently redirecting. The API enforces the same rules.
  if (roles && !roles.includes(user.role)) return <AccessDenied />

  return <Outlet />
}
