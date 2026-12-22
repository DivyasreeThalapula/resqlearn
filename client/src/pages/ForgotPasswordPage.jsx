import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/TextField'
import { authApi } from '../features/auth/api/authApi'
import { validateEmail } from '../features/auth/validation'
import { useEmailCapability } from '../features/account/useEmailCapability'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../i18n/useI18n'

export function ForgotPasswordPage() {
  const { t } = useI18n()
  useDocumentTitle(t('forgotPassword.pageTitle'))
  const emailEnabled = useEmailCapability()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    const problem = validateEmail(email)
    setError(problem ?? '')
    if (problem) return
    setIsSubmitting(true)
    try {
      // The same answer comes back whether or not the account exists.
      await authApi.forgotPassword(email.trim())
      setSent(t('forgotPassword.sent'))
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('forgotPassword.heading')}</h2>
      <p className="mt-2 mb-8 text-sm text-slate-600">{t('forgotPassword.intro')}</p>
      {emailEnabled === false ? (
        <Alert variant="info">{t('forgotPassword.unavailable')}</Alert>
      ) : sent ? (
        <Alert variant="success">{sent}</Alert>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-5">
          <TextField
            label={t('login.email')}
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={error}
            autoFocus
          />
          <Button type="submit" className="w-full" isLoading={isSubmitting} loadingText={t('forgotPassword.submitting')}>
            {t('forgotPassword.submit')}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
          {t('common.backToLogin')}
        </Link>
      </p>
    </>
  )
}
