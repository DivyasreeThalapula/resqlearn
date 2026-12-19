// Mirrors the server rules so users get instant feedback. The server still
// validates everything; these checks are only for convenience.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const validateEmail = (email) => {
  if (!email.trim()) return 'Email is required'
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email address'
  return null
}

export const validateName = (name) => {
  const trimmedName = name.trim()
  if (trimmedName.length < 2) return 'Name must be at least 2 characters'
  if (trimmedName.length > 80) return 'Name must be at most 80 characters'
  return null
}

export const validateNewPassword = (password) => {
  if (password.length < 8) return 'Password must be at least 8 characters'
  // \p{L} = a letter in any script (English, Hindi, Telugu, Tamil, ...), not only A-Z.
  if (!/\p{L}/u.test(password)) return 'Password must contain at least one letter'
  if (!/\d/.test(password)) return 'Password must contain at least one number'
  // bcrypt's limit is 72 BYTES (UTF-8), not characters: emoji and many
  // non-English letters use 2-4 bytes each, so count bytes like the server does.
  if (new TextEncoder().encode(password).length > 72)
    return 'Password is too long (maximum 72 bytes; emoji and some letters count as 2-4)'
  return null
}

/** Drops entries without a message, so `{}` means "no errors". */
export const compactErrors = (errors) =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message))

export const validateLogin = ({ email, password }) =>
  compactErrors({
    email: validateEmail(email),
    password: password ? null : 'Password is required',
  })

export const validateRegister = ({ name, email, password, confirmPassword, acceptPrivacyNotice, confirmAdult }) => {
  let confirmError = null
  if (!confirmPassword) confirmError = 'Please confirm your password'
  else if (confirmPassword !== password) confirmError = 'Passwords do not match'

  return compactErrors({
    name: validateName(name),
    email: validateEmail(email),
    password: validateNewPassword(password),
    confirmPassword: confirmError,
    confirmAdult: confirmAdult
      ? null
      : 'You must be 18 or older to create your own account. Younger students are added by their school.',
    acceptPrivacyNotice: acceptPrivacyNotice ? null : 'You must accept the privacy notice to create an account',
  })
}

export const validateChangePassword = ({ currentPassword, newPassword, confirmPassword }) => {
  let newError = validateNewPassword(newPassword)
  if (!newError && currentPassword && newPassword === currentPassword)
    newError = 'New password must be different from your current password'

  let confirmError = null
  if (!confirmPassword) confirmError = 'Please confirm your new password'
  else if (confirmPassword !== newPassword) confirmError = 'Passwords do not match'

  return compactErrors({
    currentPassword: currentPassword ? null : 'Current password is required',
    newPassword: newError,
    confirmPassword: confirmError,
  })
}
