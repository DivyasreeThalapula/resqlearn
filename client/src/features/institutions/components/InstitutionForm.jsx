import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Select } from '../../../components/ui/Select'
import { TextField } from '../../../components/ui/TextField'
import { ADDRESS_FIELDS, INSTITUTION_TYPE_OPTIONS } from '../constants'
import { validateInstitution } from '../validation'

const CONTACT_KEYS = ['email', 'phone', 'website']
const IDENTITY_KEYS = ['name', 'code', 'institutionType']

const toFormValues = (institution) => ({
  name: institution?.name ?? '',
  code: institution?.code ?? '',
  institutionType: institution?.institutionType ?? '',
  email: institution?.email ?? '',
  phone: institution?.phone ?? '',
  website: institution?.website ?? '',
  ...Object.fromEntries(ADDRESS_FIELDS.map(({ key }) => [key, institution?.address?.[key.split('.')[1]] ?? ''])),
  'admin.name': '',
  'admin.email': '',
  'admin.password': '',
})

/**
 * Builds the API payload. When creating, empty optional fields are left out;
 * when editing they are sent as "" so the server clears them.
 */
const toPayload = (values, { mode, withAdmin }) => {
  const isCreate = mode === 'create'
  const include = (value) => (isCreate ? value.trim() !== '' : true)
  const payload = {}

  if (mode !== 'admin') for (const key of IDENTITY_KEYS) payload[key] = values[key].trim()
  for (const key of CONTACT_KEYS) if (include(values[key])) payload[key] = values[key].trim()

  const address = {}
  for (const { key } of ADDRESS_FIELDS) {
    if (include(values[key])) address[key.split('.')[1]] = values[key].trim()
  }
  if (Object.keys(address).length > 0) payload.address = address

  if (isCreate && withAdmin) {
    payload.admin = {
      name: values['admin.name'].trim(),
      email: values['admin.email'].trim(),
      password: values['admin.password'],
    }
  }
  return payload
}

/**
 * mode: 'create' (super admin, new institution, optional first admin)
 *       'super'  (super admin editing everything)
 *       'admin'  (institution admin editing contact details only)
 */
export function InstitutionForm({ mode, institution, onSubmit, onCancel, submitLabel }) {
  const [values, setValues] = useState(() => toFormValues(institution))
  const [withAdmin, setWithAdmin] = useState(mode === 'create')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const showIdentity = mode !== 'admin'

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
    const validationErrors = validateInstitution(values, {
      identity: showIdentity,
      admin: mode === 'create' && withAdmin,
    })
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setIsSubmitting(true)
    try {
      await onSubmit(toPayload(values, { mode, withAdmin }))
    } catch (error) {
      const fieldErrors = { ...error.fieldErrors }
      if (error.status === 409 && /code/i.test(error.message)) fieldErrors.code = error.message
      else if (error.status === 409 && /email/i.test(error.message)) fieldErrors['admin.email'] = error.message
      else setFormError(error.message)
      setErrors(fieldErrors)
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError && <Alert variant="error">{formError}</Alert>}

      {showIdentity && (
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-sm font-semibold text-slate-900">Institution</legend>
          <div className="sm:col-span-2">
            <TextField label="Name" autoComplete="organization" maxLength={120} {...field('name')} />
          </div>
          <TextField
            label="Code"
            hint="Unique, e.g. GHS-HYD-01. Letters, numbers and hyphens."
            maxLength={20}
            {...field('code')}
          />
          <Select
            label="Type"
            options={[{ value: '', label: 'Choose…' }, ...INSTITUTION_TYPE_OPTIONS]}
            {...field('institutionType')}
          />
        </fieldset>
      )}

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-semibold text-slate-900">Contact details (optional)</legend>
        <TextField label="Contact email" type="email" autoComplete="off" {...field('email')} />
        <TextField label="Phone" type="tel" placeholder="+91 40 2345 6789" {...field('phone')} />
        <div className="sm:col-span-2">
          <TextField label="Website" type="url" placeholder="https://" {...field('website')} />
        </div>
        {ADDRESS_FIELDS.map(({ key, label, maxLength }) => (
          <div key={key} className={key === 'address.street' ? 'sm:col-span-2' : ''}>
            <TextField label={label} maxLength={maxLength} {...field(key)} />
          </div>
        ))}
      </fieldset>

      {mode === 'create' && (
        <fieldset className="space-y-4 rounded-xl border border-slate-200 p-4">
          <legend className="px-1 text-sm font-semibold text-slate-900">First administrator</legend>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={withAdmin}
              onChange={(event) => setWithAdmin(event.target.checked)}
              className="size-4 rounded border-slate-300 text-brand-600"
            />
            Create the institution&apos;s administrator now
          </label>
          {withAdmin && (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Administrator name" autoComplete="off" {...field('admin.name')} />
              <TextField label="Administrator email" type="email" autoComplete="off" {...field('admin.email')} />
              <div className="sm:col-span-2">
                <TextField
                  label="Temporary password"
                  type="password"
                  autoComplete="new-password"
                  hint="Share it with the administrator securely. At least 8 characters with a letter and a number."
                  {...field('admin.password')}
                />
              </div>
            </div>
          )}
        </fieldset>
      )}

      <div className="flex justify-end gap-3">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" isLoading={isSubmitting} loadingText="Saving…">
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
