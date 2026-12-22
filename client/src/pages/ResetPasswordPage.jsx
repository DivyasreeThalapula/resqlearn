import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/TextField'
import { authApi } from '../features/auth/api/authApi'
import { useAuth } from '../features/auth/useAuth'
import { validateNewPassword } from '../features/auth/validation'
import { takeTokenFromLocation } from '../features/account/linkToken'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../i18n/useI18n'

export function ResetPasswordPage() {
  const { t } = useI18n()
  useDocumentTitle(t('resetPassword.pageTitle'))
  const navigate = useNavigate()
  const { status, logout } = useAuth()
  const [token] = useState(() => takeTokenFromLocation())
  const [values, setValues] = useState({ newPassword: '', confirmPassword: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const change = (event) => setValues((current) => ({ ...current, [event.target.name]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    const nextErrors = {
      newPassword: validateNewPassword(values.newPassword) ?? undefined,
      confirmPassword: values.confirmPassword !== values.newPassword ? t('resetPassword.mismatch') : undefined,
    }
    setErrors(nextErrors)
    if (nextErrors.newPassword || nextErrors.confirmPassword) return
    setIsSubmitting(true)
    try {
      await authApi.resetPassword(token, values.newPassword)
      // Every session has ended, including this browser's if it had one.
      if (status === 'authenticated') await logout().catch(() => {})
      navigate('/login', { replace: true, state: { passwordChanged: true } })
    } catch (err) {
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('resetPassword.heading')}</h2>
      <p className="mt-2 mb-8 text-sm text-slate-600">{t('resetPassword.intro')}</p>
      {!token ? (
        <Alert variant="error">{t('resetPassword.missingToken')}</Alert>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-5">
          {formError && <Alert variant="error">{formError}</Alert>}
          <TextField
            label={t('resetPassword.newPassword')}
            name="newPassword"
            type="password"
            autoComplete="new-password"
            value={values.newPassword}
            onChange={change}
            error={errors.newPassword}
            hint={t('resetPassword.passwordHint')}
            autoFocus
          />
          <TextField
            label={t('resetPassword.confirmPassword')}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={change}
            error={errors.confirmPassword}
          />
          <Button type="submit" className="w-full" isLoading={isSubmitting} loadingText={t('resetPassword.submitting')}>
            {t('resetPassword.submit')}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link to="/forgot-password" className="font-semibold text-brand-600 hover:text-brand-700">
          {t('resetPassword.requestNew')}
        </Link>
      </p>
    </>
  )
}
