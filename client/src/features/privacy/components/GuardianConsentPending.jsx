import { Button } from '../../../components/ui/Button'
import { useAuth } from '../../auth/useAuth'

/** For students whose school must first record a parent's or guardian's consent. */
export function GuardianConsentPending() {
  const { logout } = useAuth()
  return (
    <div className="flex min-h-svh items-center justify-center px-6">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Waiting for consent</h1>
        <p className="text-sm text-slate-600">
          Your school or college needs to record consent from your parent or guardian before you can use ResQLearn.
          Please ask your teacher or school administrator.
        </p>
        <Button variant="secondary" onClick={() => logout().catch(() => {})}>
          Log out
        </Button>
      </div>
    </div>
  )
}
