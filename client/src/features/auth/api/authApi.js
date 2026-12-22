import { apiClient } from '../../../services/apiClient'

const data = (res) => res.data

export const authApi = {
  register: (payload) => apiClient.post('/auth/register', payload).then((res) => res.data.user),

  // A 401 here means "wrong credentials", not "session expired".
  // Resolves to { user } or, with two-step verification on, { mfaRequired: true }.
  login: (credentials) => apiClient.post('/auth/login', credentials, { skipUnauthorizedHandler: true }).then(data),

  logout: () => apiClient.post('/auth/logout'),

  // Ends this user's other sessions; the API renews this browser's cookie.
  changePassword: (payload) => apiClient.patch('/auth/password', payload).then((res) => res.data.user),
  revokeOtherSessions: () => apiClient.post('/auth/sessions/revoke').then(data),

  // A 401 here simply means "not logged in".
  getCurrentUser: () => apiClient.get('/auth/me', { skipUnauthorizedHandler: true }).then((res) => res.data.user),

  updatePreferences: (payload) => apiClient.patch('/auth/preferences', payload).then((res) => res.data.user),

  // ----- Email (verification and password reset) -----
  capabilities: () => apiClient.get('/auth/capabilities').then((res) => res.data.capabilities),
  forgotPassword: (email) => apiClient.post('/auth/password/forgot', { email }).then(data),
  resetPassword: (token, newPassword) => apiClient.post('/auth/password/reset', { token, newPassword }).then(data),
  verifyEmail: (token) => apiClient.post('/auth/email/verify', { token }).then(data),
  resendVerification: () => apiClient.post('/auth/email/resend').then(data),

  // ----- Two-step verification -----
  // { code } or { recoveryCode }. A 401 means the sign-in step expired.
  verifyMfa: (payload) => apiClient.post('/auth/mfa/challenge', payload, { skipUnauthorizedHandler: true }).then(data),
  mfaStatus: () => apiClient.get('/auth/mfa').then((res) => res.data.mfa),
  mfaSetup: () => apiClient.post('/auth/mfa/setup').then((res) => res.data.setup),
  mfaEnable: (code) => apiClient.post('/auth/mfa/enable', { code }).then(data),
  mfaDisable: (payload) => apiClient.post('/auth/mfa/disable', payload).then(data),
  mfaRecoveryCodes: (code) => apiClient.post('/auth/mfa/recovery-codes', { code }).then(data),
}
