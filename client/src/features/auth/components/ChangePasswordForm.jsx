import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { TextField } from '../../../components/ui/TextField'
import { useAuth } from '../useAuth'
import { validateChangePassword } from '../validation'

const INITIAL_VALUES = { currentPassword: '', newPassword: '', confirmPassword: '' }

/**
 * Changes the signed-in user's password. On success every other session ends
 * (the API renews this browser's cookie) and `onSuccess` is called.
 * `currentLabel` lets the forced-change screen call it the temporary password.
 */
export function ChangePasswordForm({ onSuccess, currentLabel = 'Current password', submitLabel = 'Change password' }) {
  const { changePassword } = useAuth()
  const [values, setValues] = useState(INITIAL_VALUES)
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

    const validationErrors = validateChangePassword(values)
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setIsSubmitting(true)
    try {
      // confirmPassword is checked here only; the API never receives it.
      await changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword })
      setValues(INITIAL_VALUES)
      setIsSubmitting(false)
      onSuccess?.()
    } catch (error) {
      const fieldErrors = error.fieldErrors ?? {}
      setErrors(fieldErrors)
      if (Object.keys(fieldErrors).length === 0) setFormError(error.message)
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && <Alert variant="error">{formError}</Alert>}

      <TextField
        label={currentLabel}
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        value={values.currentPassword}
        onChange={handleChange}
        error={errors.currentPassword}
      />
      <TextField
        label="New password"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        value={values.newPassword}
        onChange={handleChange}
        error={errors.newPassword}
        hint="At least 8 characters, including a letter and a number."
      />
      <TextField
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        value={values.confirmPassword}
        onChange={handleChange}
        error={errors.confirmPassword}
      />

      <Button type="submit" isLoading={isSubmitting} loadingText="Saving…">
        {submitLabel}
      </Button>
    </form>
  )
}
