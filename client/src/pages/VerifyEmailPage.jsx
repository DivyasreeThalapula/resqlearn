import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Spinner } from '../components/ui/Spinner'
import { authApi } from '../features/auth/api/authApi'
import { useAuth } from '../features/auth/useAuth'
import { takeTokenFromLocation } from '../features/account/linkToken'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../i18n/useI18n'

/** Opened from the confirmation email; works signed in or not. */
export function VerifyEmailPage() {
  const { t } = useI18n()
  useDocumentTitle(t('verifyEmail.pageTitle'))
  const { updateUser, status } = useAuth()
  const [token] = useState(() => takeTokenFromLocation())
  const [state, setState] = useState(token ? { kind: 'working' } : { kind: 'error', message: t('verifyEmail.missingToken') })
  const started = useRef(false)

  useEffect(() => {
    // Once only, even in React's development double-render: the link works once.
    if (!token || started.current) return
    started.current = true
    authApi
      .verifyEmail(token)
      .then((result) => {
        updateUser?.(result.user)
        setState({ kind: 'done' })
      })
      .catch((err) => setState({ kind: 'error', message: err.message }))
  }, [token, updateUser])

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('verifyEmail.pageTitle')}</h2>
      {state.kind === 'working' && (
        <p className="flex items-center gap-3 text-sm text-slate-600" role="status">
          <Spinner className="size-5" /> {t('verifyEmail.verifying')}
        </p>
      )}
      {state.kind === 'done' && <Alert variant="success">{t('verifyEmail.success')}</Alert>}
      {state.kind === 'error' && <Alert variant="error">{state.message}</Alert>}
      <Link to={status === 'authenticated' ? '/dashboard' : '/login'} className="inline-block font-semibold text-brand-600 hover:text-brand-700">
        {status === 'authenticated' ? t('verifyEmail.goToApp') : t('common.backToLogin')}
      </Link>
    </div>
  )
}
