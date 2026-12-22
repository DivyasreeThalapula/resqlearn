import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ROLE_LABELS } from '../constants/roles'
import { authApi } from '../features/auth/api/authApi'
import { ChangePasswordForm } from '../features/auth/components/ChangePasswordForm'
import { useAuth } from '../features/auth/useAuth'
import { privacyApi } from '../features/privacy/api/privacyApi'
import { formatDate } from '../features/institutions/constants'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { PreferencesSection } from '../features/account/PreferencesSection'
import { TwoStepSection } from '../features/account/TwoStepSection'
import { useI18n } from '../i18n/useI18n'
import { IconTile } from '../components/ui/Card'

function Section({ title, description, icon, children }) {
  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
      <div className="flex items-start gap-3">
        {icon && <IconTile name={icon} size="sm" />}
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

/** The signed-in user's details, password change and "sign out everywhere". */
export function ProfilePage() {
  useDocumentTitle('Your profile')
  const { user, revokeOtherSessions } = useAuth()
  const { t } = useI18n()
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

  const [downloadError, setDownloadError] = useState('')
  const [isDownloading, setIsDownloading] = useState(false)
  const downloadMyData = async () => {
    setDownloadError('')
    setIsDownloading(true)
    try {
      await privacyApi.downloadMyData()
    } catch (err) {
      setDownloadError(err.message)
    } finally {
      setIsDownloading(false)
    }
  }

  const signOutOthers = async () => {
    await revokeOtherSessions()
    setSessionsNotice('You have been signed out on all other devices. You are still signed in here.')
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="animate-rise-in flex items-center gap-4 rounded-3xl bg-brand-50 p-5 ring-1 ring-brand-100 sm:p-6">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-alert-100 text-xl font-black text-alert-800 ring-4 ring-white">
          {user.name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase())
            .join('')}
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-black tracking-tight text-slate-900">Your profile</h1>
          <p className="truncate font-semibold text-slate-600">
            {user.name} · {ROLE_LABELS[user.role] ?? user.role}
          </p>
        </div>
      </header>

      <Section icon="user" title="Account details" description="To change your name or email, ask your institution's administrator.">
        <dl className="grid gap-4 sm:grid-cols-2">
          {details.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-xs font-extrabold tracking-wide text-slate-500 uppercase">{label}</dt>
              <dd className="mt-1 text-sm font-semibold break-words text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section icon="settings" title={t('settings.title')} description={t('settings.intro')}>
        <PreferencesSection />
      </Section>

      {user.security?.mfaAvailable && (
        <Section icon="shieldCheck" title={t('mfa.profileTitle')}>
          <TwoStepSection />
        </Section>
      )}

      <Section icon="lock" title="Change password" description="You will stay signed in here and be signed out on all other devices.">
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

      <Section
        title="Your data and privacy"
        description="Download a copy of everything ResQLearn stores about you: your account, progress and quiz attempts."
      >
        <p className="mb-4 text-sm text-slate-600">
          You accepted privacy notice version {user.privacy?.noticeVersion ?? '–'} on{' '}
          {formatDate(user.privacy?.noticeAcceptedAt)}.{' '}
          <Link to="/privacy" className="font-semibold text-brand-600 hover:text-brand-700">
            Read the privacy notice
          </Link>
        </p>
        {downloadError && (
          <div className="mb-4">
            <Alert variant="error">{downloadError}</Alert>
          </div>
        )}
        <Button variant="secondary" onClick={downloadMyData} isLoading={isDownloading} loadingText="Preparing…">
          Download my data
        </Button>
        <p className="mt-4 text-sm text-slate-600">
          To have your personal data deleted, ask your school or college administrator
          {user.institution ? '' : ' or contact us (see the privacy notice)'}.
        </p>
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
