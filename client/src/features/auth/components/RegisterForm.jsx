import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { TextField } from '../../../components/ui/TextField'
import { PRIVACY_NOTICE_VERSION } from '../../privacy/privacyNotice'
import { useAuth } from '../useAuth'
import { validateRegister } from '../validation'

const INITIAL_VALUES = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  acceptPrivacyNotice: false,
  confirmAdult: false,
}

function Checkbox({ name, checked, onChange, error, children }) {
  const messageId = `${name}-message`
  return (
    <div>
      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input
          type="checkbox"
          name={name}
          checked={checked}
          onChange={onChange}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? messageId : undefined}
          className="mt-0.5 size-4 shrink-0 rounded border-slate-300"
        />
        <span>{children}</span>
      </label>
      {error && (
        <p id={messageId} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}

export function RegisterForm() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [values, setValues] = useState(INITIAL_VALUES)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')

    const validationErrors = validateRegister(values)
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setIsSubmitting(true)
    try {
      // confirmPassword is checked here only; the API never receives it.
      const email = values.email.trim()
      await register({
        name: values.name.trim(),
        email,
        password: values.password,
        acceptPrivacyNotice: values.acceptPrivacyNotice,
        privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
        confirmAdult: values.confirmAdult,
      })
      navigate('/login', { replace: true, state: { registered: true, email } })
    } catch (error) {
      if (error.status === 409) {
        setErrors({ email: error.message })
      } else {
        setErrors(error.fieldErrors ?? {})
        setFormError(error.message)
      }
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && <Alert variant="error">{formError}</Alert>}

      <TextField
        label="Full name"
        name="name"
        autoComplete="name"
        value={values.name}
        onChange={handleChange}
        error={errors.name}
        autoFocus
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        value={values.email}
        onChange={handleChange}
        error={errors.email}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        value={values.password}
        onChange={handleChange}
        error={errors.password}
        hint="At least 8 characters, including a letter and a number."
      />
      <TextField
        label="Confirm password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        value={values.confirmPassword}
        onChange={handleChange}
        error={errors.confirmPassword}
      />

      <Checkbox
        name="confirmAdult"
        checked={values.confirmAdult}
        onChange={handleChange}
        error={errors.confirmAdult}
      >
        I am 18 or older. (Students under 18 are given an account by their school or college.)
      </Checkbox>
      <Checkbox
        name="acceptPrivacyNotice"
        checked={values.acceptPrivacyNotice}
        onChange={handleChange}
        error={errors.acceptPrivacyNotice}
      >
        I have read and accept the{' '}
        <Link to="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand-600 hover:text-brand-700">
          privacy notice
        </Link>
        .
      </Checkbox>

      <Button type="submit" className="w-full" isLoading={isSubmitting} loadingText="Creating account…">
        Create account
      </Button>

      <p className="text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
          Log in
        </Link>
      </p>
    </form>
  )
}
