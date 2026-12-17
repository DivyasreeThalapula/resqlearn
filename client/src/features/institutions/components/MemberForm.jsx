import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { TextField } from '../../../components/ui/TextField'
import { validateMember } from '../validation'

/** Add (name, email, temporary password) or edit (name, email) a person. */
export function MemberForm({ member, onSubmit, onCancel, submitLabel }) {
  const isNew = !member
  const [values, setValues] = useState({ name: member?.name ?? '', email: member?.email ?? '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const field = (key) => ({
    name: key,
    value: values[key],
    error: errors[key],
    onChange: (event) => {
      setValues((current) => ({ ...current, [key]: event.target.value }))
      if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }))
    },
  })

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    const validationErrors = validateMember(values, { includePassword: isNew })
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    const payload = { name: values.name.trim(), email: values.email.trim() }
    if (isNew) payload.password = values.password

    setIsSubmitting(true)
    try {
      await onSubmit(payload)
    } catch (error) {
      if (error.status === 409) setErrors({ email: error.message })
      else {
        setErrors(error.fieldErrors ?? {})
        setFormError(error.message)
      }
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && <Alert variant="error">{formError}</Alert>}
      <TextField label="Full name" autoComplete="off" {...field('name')} />
      <TextField label="Email" type="email" autoComplete="off" {...field('email')} />
      {isNew && (
        <TextField
          label="Temporary password"
          type="password"
          autoComplete="new-password"
          hint="Share it securely. At least 8 characters with a letter and a number."
          {...field('password')}
        />
      )}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingText="Saving…">
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
