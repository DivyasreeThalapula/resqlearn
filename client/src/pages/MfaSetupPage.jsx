import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/TextField'
import { authApi } from '../features/auth/api/authApi'
import { useAuth } from '../features/auth/useAuth'
import { RecoveryCodesPanel } from '../features/account/RecoveryCodesPanel'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../i18n/useI18n'

/** Turning on two-step verification. Required for super admins (ProtectedRoute sends them here). */
export function MfaSetupPage() {
  const { t } = useI18n()
  useDocumentTitle(t('mfa.setupTitle'))
  const { user, updateUser, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const required = Boolean(user.security?.mfaSetupRequired)
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const [recovery, setRecovery] = useState(null)

  const start = async () => {
    setError('')
    setIsWorking(true)
    try {
      setSetup(await authApi.mfaSetup())
    } catch (err) {
      setError(err.message)
    } finally {
      setIsWorking(false)
    }
  }

  const enable = async (event) => {
    event.preventDefault()
    setError('')
    setIsWorking(true)
    try {
      const result = await authApi.mfaEnable(code.trim())
      setRecovery({ codes: result.recoveryCodes, user: result.user })
      setSetup(null) // the secret leaves memory as soon as it's no longer needed
    } catch (err) {
      setError(err.fieldErrors?.code ?? err.message)
    } finally {
      setIsWorking(false)
    }
  }

  if (recovery) {
    return (
      <RecoveryCodesPanel
        codes={recovery.codes}
        onDone={() => {
          updateUser(recovery.user)
          navigate(location.state?.from ?? '/profile', { replace: true })
        }}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('mfa.setupTitle')}</h2>
        {required && <p className="mt-2 text-sm text-slate-600">{t('mfa.setupRequiredIntro')}</p>}
        <p className="mt-2 text-sm text-slate-600">{t('mfa.setupIntro')}</p>
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      {!setup ? (
        <div className="flex flex-wrap gap-3">
          <Button onClick={start} isLoading={isWorking} loadingText={t('mfa.starting')}>
            {t('mfa.start')}
          </Button>
          {required ? (
            <Button variant="secondary" onClick={() => logout().catch(() => {})}>
              {t('common.logOut')}
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => navigate('/profile')}>
              {t('common.cancel')}
            </Button>
          )}
        </div>
      ) : (
        <form onSubmit={enable} noValidate className="space-y-5">
          <p className="text-sm text-slate-700">{t('mfa.step1')}</p>
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{t('mfa.secretLabel')}</p>
            <p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-base tracking-wider break-all text-slate-900">
              {setup.secret.match(/.{1,4}/g).join(' ')}
            </p>
            <a href={setup.otpauthUrl} className="mt-2 inline-block text-sm font-semibold text-brand-600 hover:text-brand-700">
              {t('mfa.openInApp')}
            </a>
          </div>
          <p className="text-sm text-slate-700">{t('mfa.step2')}</p>
          <TextField
            label={t('mfa.code')}
            name="code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoComplete="one-time-code"
            inputMode="numeric"
            maxLength={6}
            autoFocus
          />
          <Button type="submit" className="w-full" isLoading={isWorking} loadingText={t('mfa.enabling')}>
            {t('mfa.enable')}
          </Button>
        </form>
      )}
    </div>
  )
}
