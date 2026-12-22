import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { TextField } from '../../../components/ui/TextField'
import { useI18n } from '../../../i18n/useI18n'
import { MfaChallengeForm } from '../../account/MfaChallengeForm'
import { useEmailCapability } from '../../account/useEmailCapability'
import { useAuth } from '../useAuth'
import { validateLogin } from '../validation'

export function LoginForm() {
  const { t } = useI18n()
  const { login } = useAuth()
  const location = useLocation()
  const emailEnabled = useEmailCapability()
  const justRegistered = location.state?.registered === true
  const passwordChanged = location.state?.passwordChanged === true

  const [values, setValues] = useState({ email: location.state?.email ?? '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [mfaRequired, setMfaRequired] = useState(false)

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')

    const validationErrors = validateLogin(values)
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setIsSubmitting(true)
    try {
      // On success the user is redirected by PublicOnlyRoute.
      const result = await login({ email: values.email.trim(), password: values.password })
      if (result?.mfaRequired) {
        setMfaRequired(true)
        setIsSubmitting(false)
      }
    } catch (error) {
      setErrors(error.fieldErrors ?? {})
      setFormError(error.message)
      setIsSubmitting(false)
    }
  }

  if (mfaRequired) {
    return (
      <MfaChallengeForm
        onExpired={(message) => {
          setMfaRequired(false)
          setValues((current) => ({ ...current, password: '' }))
          setFormError(message)
        }}
      />
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {justRegistered && !formError && <Alert variant="success">{t('login.registered')}</Alert>}
      {passwordChanged && !formError && <Alert variant="success">{t('login.passwordChanged')}</Alert>}
      {formError && <Alert variant="error">{formError}</Alert>}

      <TextField
        label={t('login.email')}
        name="email"
        type="email"
        autoComplete="email"
        value={values.email}
        onChange={handleChange}
        error={errors.email}
        autoFocus={!values.email}
      />
      <TextField
        label={t('login.password')}
        name="password"
        type="password"
        autoComplete="current-password"
        value={values.password}
        onChange={handleChange}
        error={errors.password}
        autoFocus={Boolean(values.email)}
      />

      <Button type="submit" className="w-full" isLoading={isSubmitting} loadingText={t('login.submitting')}>
        {t('login.submit')}
      </Button>

      {emailEnabled === true && (
        <p className="text-center text-sm">
          <Link to="/forgot-password" className="font-semibold text-brand-600 hover:text-brand-700">
            {t('login.forgotPassword')}
          </Link>
        </p>
      )}
      {emailEnabled === false && <p className="text-center text-sm text-slate-600">{t('login.noEmailReset')}</p>}

      <p className="text-center text-sm text-slate-600">
        {t('login.newHere')}{' '}
        <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
          {t('login.createAccount')}
        </Link>
      </p>
    </form>
  )
}
