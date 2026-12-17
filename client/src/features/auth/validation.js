// Mirrors the server rules so users get instant feedback. The server still
// validates everything; these checks are only for convenience.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const validateEmail = (email) => {
  if (!email.trim()) return 'Email is required'
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email address'
  return null
}

export const validateLogin = ({ email, password }) => {
  const errors = {}
  const emailError = validateEmail(email)
  if (emailError) errors.email = emailError
  if (!password) errors.password = 'Password is required'
  return errors
}

export const validateRegister = ({ name, email, password, confirmPassword }) => {
  const errors = {}
  const trimmedName = name.trim()
  if (trimmedName.length < 2) errors.name = 'Name must be at least 2 characters'
  else if (trimmedName.length > 80) errors.name = 'Name must be at most 80 characters'

  const emailError = validateEmail(email)
  if (emailError) errors.email = emailError

  if (password.length < 8) errors.password = 'Password must be at least 8 characters'
  // \p{L} = a letter in any script (English, Hindi, Telugu, Tamil, ...), not only A-Z.
  else if (!/\p{L}/u.test(password)) errors.password = 'Password must contain at least one letter'
  else if (!/\d/.test(password)) errors.password = 'Password must contain at least one number'
  // bcrypt's limit is 72 BYTES (UTF-8), not characters: emoji and many
  // non-English letters use 2-4 bytes each, so count bytes like the server does.
  else if (new TextEncoder().encode(password).length > 72)
    errors.password = 'Password is too long (maximum 72 bytes; emoji and some letters count as 2-4)'

  if (!confirmPassword) errors.confirmPassword = 'Please confirm your password'
  else if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match'

  return errors
}
