import { useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { useI18n } from '../../i18n/useI18n'
import { useAuth } from '../auth/useAuth'

/** The second sign-in step: a code from the authenticator app, or one recovery code. */
export function MfaChallengeForm({ onExpired }) {
  const { t } = useI18n()
  const { verifyMfa } = useAuth()
  const [useRecovery, setUseRecovery] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const result = await verifyMfa(useRecovery ? { recoveryCode: value.trim() } : { code: value.trim() })
      if (typeof result.recoveryCodesRemaining === 'number') {
        setNotice(t('mfa.recoveryRemaining', { count: result.recoveryCodesRemaining }))
      }
      // On success the user is redirected by PublicOnlyRoute.
    } catch (err) {
      if (err.status === 401) onExpired?.(err.message)
      else setError(err.fieldErrors?.code ?? err.fieldErrors?.recoveryCode ?? err.message)
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('mfa.challengeTitle')}</h2>
        <p className="mt-2 text-sm text-slate-600">{useRecovery ? t('mfa.recoveryIntro') : t('mfa.challengeIntro')}</p>
      </div>
      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}
      <TextField
        key={useRecovery ? 'recovery' : 'code'}
        label={useRecovery ? t('mfa.recoveryCode') : t('mfa.code')}
        name={useRecovery ? 'recoveryCode' : 'code'}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        autoComplete="one-time-code"
        inputMode={useRecovery ? 'text' : 'numeric'}
        maxLength={useRecovery ? 11 : 6}
        autoFocus
      />
      <Button type="submit" className="w-full" isLoading={isSubmitting} loadingText={t('mfa.verifying')}>
        {t('mfa.verify')}
      </Button>
      <button
        type="button"
        className="w-full text-center text-sm font-semibold text-brand-600 hover:text-brand-700"
        onClick={() => {
          setUseRecovery((current) => !current)
          setValue('')
          setError('')
        }}
      >
        {useRecovery ? t('mfa.useApp') : t('mfa.useRecovery')}
      </button>
    </form>
  )
}
