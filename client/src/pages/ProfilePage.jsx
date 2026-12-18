import { useCallback, useState } from 'react'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ROLE_LABELS } from '../constants/roles'
import { authApi } from '../features/auth/api/authApi'
import { ChangePasswordForm } from '../features/auth/components/ChangePasswordForm'
import { useAuth } from '../features/auth/useAuth'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

function Section({ title, description, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

/** The signed-in user's details, password change and "sign out everywhere". */
export function ProfilePage() {
  useDocumentTitle('Your profile')
  const { user, revokeOtherSessions } = useAuth()
  const [passwordNotice, setPasswordNotice] = useState('')
  const [sessionsNotice, setSessionsNotice] = useState('')
  const [isConfirmingSignOut, setIsConfirmingSignOut] = useState(false)

  // "Who am I" also returns the institution's name, which members can't look up themselves.
  const loadMe = useCallback(() => authApi.getCurrentUser(), [])
  const { data: me } = useApiData(loadMe)
  const institutionName = me?.institutionName ?? null

  const details = [
    { label: 'Name', value: user.name },
    { label: 'Email', value: user.email },
    { label: 'Role', value: ROLE_LABELS[user.role] ?? user.role },
    { label: 'Institution', value: user.institution ? (institutionName ?? '…') : 'None (public learner)' },
  ]

  const signOutOthers = async () => {
    await revokeOtherSessions()
    setSessionsNotice('You have been signed out on all other devices. You are still signed in here.')
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Your profile</h1>

      <Section title="Account details" description="To change your name or email, ask your institution's administrator.">
        <dl className="grid gap-4 sm:grid-cols-2">
          {details.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</dt>
              <dd className="mt-1 break-all text-sm text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Change password" description="You will stay signed in here and be signed out on all other devices.">
        {passwordNotice && (
          <div className="mb-5">
            <Alert variant="success">{passwordNotice}</Alert>
          </div>
        )}
        <ChangePasswordForm
          onSuccess={() => setPasswordNotice('Your password was changed. Other devices have been signed out.')}
        />
      </Section>

      <Section
        title="Signed-in devices"
        description="If you used ResQLearn on a shared or lost device, sign out everywhere else."
      >
        {sessionsNotice && (
          <div className="mb-5">
            <Alert variant="success">{sessionsNotice}</Alert>
          </div>
        )}
        <Button variant="secondary" onClick={() => setIsConfirmingSignOut(true)}>
          Sign out of all other devices
        </Button>
      </Section>

      {isConfirmingSignOut && (
        <ConfirmDialog
          title="Sign out of all other devices?"
          message="Every other browser or device signed in to your account will be signed out. You will stay signed in here."
          confirmLabel="Sign out other devices"
          danger={false}
          onConfirm={signOutOthers}
          onClose={() => setIsConfirmingSignOut(false)}
        />
      )}
    </div>
  )
}
