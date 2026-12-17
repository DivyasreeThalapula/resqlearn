import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { TextField } from '../../../components/ui/TextField'
import { useAuth } from '../useAuth'
import { validateLogin } from '../validation'

export function LoginForm() {
  const { login } = useAuth()
  const location = useLocation()
  const justRegistered = location.state?.registered === true

  const [values, setValues] = useState({ email: location.state?.email ?? '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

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
      await login({ email: values.email.trim(), password: values.password })
    } catch (error) {
      setErrors(error.fieldErrors ?? {})
      setFormError(error.message)
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {justRegistered && !formError && (
        <Alert variant="success">Your account has been created. Please log in.</Alert>
      )}
      {formError && <Alert variant="error">{formError}</Alert>}

      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        value={values.email}
        onChange={handleChange}
        error={errors.email}
        autoFocus={!values.email}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={values.password}
        onChange={handleChange}
        error={errors.password}
        autoFocus={Boolean(values.email)}
      />

      <Button type="submit" className="w-full" isLoading={isSubmitting} loadingText="Logging in…">
        Log in
      </Button>

      <p className="text-center text-sm text-slate-600">
        New to ResQLearn?{' '}
        <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
          Create an account
        </Link>
      </p>
    </form>
  )
}
