import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { useAuth } from '../features/auth/useAuth'
import { PRIVACY_NOTICE_VERSION } from '../features/privacy/privacyNotice'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** Shown once per notice version, after sign-in, before anything else. */
export function AcceptPrivacyNoticePage() {
  useDocumentTitle('Privacy notice')
  const { user, acceptPrivacyNotice, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [hasRead, setHasRead] = useState(false)
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const isUpdate = Boolean(user.privacy?.noticeVersion)

  const accept = async () => {
    setError('')
    setIsSaving(true)
    try {
      await acceptPrivacyNotice(PRIVACY_NOTICE_VERSION)
      navigate(location.state?.from ?? '/dashboard', { replace: true })
    } catch (err) {
      setError(err.code === 'PRIVACY_NOTICE_CHANGED' ? 'The notice has just been updated. Please reload this page.' : err.message)
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          {isUpdate ? 'Our privacy notice has changed' : 'Before you start'}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Please read how ResQLearn uses your information. It explains what we store, who can see it, how long we keep it
          and how to get a copy or have it deleted.
        </p>
      </div>
      <p>
        <Link to="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand-600 hover:text-brand-700">
          Read the privacy notice (opens in a new tab)
        </Link>
      </p>
      {error && <Alert variant="error">{error}</Alert>}
      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input
          type="checkbox"
          className="mt-0.5 size-4 rounded border-slate-300"
          checked={hasRead}
          onChange={(event) => setHasRead(event.target.checked)}
        />
        I have read the privacy notice.
      </label>
      <div className="flex gap-3">
        <Button onClick={accept} disabled={!hasRead} isLoading={isSaving} loadingText="Saving…">
          Accept and continue
        </Button>
        <Button variant="secondary" onClick={() => logout().catch(() => {})}>
          Log out
        </Button>
      </div>
    </div>
  )
}
