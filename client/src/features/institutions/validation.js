import { compactErrors, validateEmail, validateName, validateNewPassword } from '../auth/validation'

// Mirrors the server rules for instant feedback; the server validates again.
const CODE_PATTERN = /^[A-Za-z0-9-]{3,20}$/
const PHONE_PATTERN = /^\+?[0-9][0-9 -]{5,18}[0-9]$/

const isWebsite = (value) => {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.')
  } catch {
    return false
  }
}

const optional = (value, check, message) => (value.trim() && !check(value.trim()) ? message : null)

/** `values` uses flat keys matching the API paths: 'name', 'address.city', 'admin.email', ... */
export const validateInstitution = (values, { identity, admin }) => {
  const errors = {
    email: optional(values.email, (v) => !validateEmail(v), 'Enter a valid contact email'),
    phone: optional(values.phone, (v) => PHONE_PATTERN.test(v), 'Enter a valid phone number'),
    website: optional(values.website, isWebsite, 'Enter a website starting with http:// or https://'),
  }

  if (identity) {
    const name = values.name.trim()
    errors.name =
      name.length < 2 ? 'Institution name must be at least 2 characters' : name.length > 120 ? 'Institution name is too long' : null
    errors.code = CODE_PATTERN.test(values.code.trim())
      ? null
      : 'Code must be 3–20 letters, numbers or hyphens'
    errors.institutionType = values.institutionType ? null : 'Choose school or college'
  }

  if (admin) {
    errors['admin.name'] = validateName(values['admin.name'])
    errors['admin.email'] = validateEmail(values['admin.email'])
    errors['admin.password'] = validateNewPassword(values['admin.password'])
  }

  return compactErrors(errors)
}

export const validateMember = (values, { includePassword }) =>
  compactErrors({
    name: validateName(values.name),
    email: validateEmail(values.email),
    password: includePassword ? validateNewPassword(values.password) : null,
  })
