import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { ChangePasswordForm } from '../features/auth/components/ChangePasswordForm'
import { useAuth } from '../features/auth/useAuth'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/**
 * Shown when an administrator set the user's password (new account or reset).
 * The API refuses everything else until the user chooses their own password.
 */
export function ChangePasswordPage() {
  useDocumentTitle('Choose a new password')
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const destination = location.state?.from ?? '/dashboard'

  // Nothing to do here once the password has been changed.
  if (!user.mustChangePassword) return <Navigate to="/profile" replace />

  const handleLogout = async () => {
    setIsLoggingOut(true)
    await logout().catch(() => {})
  }

  return (
    <>
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Choose a new password</h2>
      <p className="mt-2 mb-8 text-sm text-slate-600">
        Hi {user.name.split(' ')[0]}, your password was set by an administrator. Choose your own password to continue.
      </p>
      <ChangePasswordForm
        currentLabel="Temporary or current password"
        submitLabel="Save and continue"
        onSuccess={() => navigate(destination, { replace: true })}
      />
      <div className="mt-6 border-t border-slate-200 pt-6">
        <Button variant="secondary" onClick={handleLogout} isLoading={isLoggingOut} loadingText="Logging out…">
          Log out instead
        </Button>
      </div>
    </>
  )
}
