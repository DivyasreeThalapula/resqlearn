import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { useAuth } from '../features/auth/useAuth'

// Only same-app paths like "/dashboard?tab=1". Rejects "//evil.com" and "/\\evil.com",
// which browsers would treat as links to another site.
const isSafeInternalPath = (path) => typeof path === 'string' && /^\/(?![/\\])/.test(path)

/**
 * For login/register: logged-in users are sent on to the app instead.
 * If the session check failed because the server was unreachable ('error'),
 * the form is still shown; trying to log in will report the problem.
 */
export function PublicOnlyRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <FullPageLoader label="Checking your session…" fullscreen />

  if (status === 'authenticated') {
    const from = location.state?.from
    return <Navigate to={isSafeInternalPath(from) ? from : '/dashboard'} replace />
  }

  return <Outlet />
}
