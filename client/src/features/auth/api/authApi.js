import { apiClient } from '../../../services/apiClient'

export const authApi = {
  register: (data) => apiClient.post('/auth/register', data).then((res) => res.data.user),

  // A 401 here means "wrong credentials", not "session expired".
  login: (credentials) =>
    apiClient
      .post('/auth/login', credentials, { skipUnauthorizedHandler: true })
      .then((res) => res.data.user),

  logout: () => apiClient.post('/auth/logout'),

  // Ends this user's other sessions; the API renews this browser's cookie.
  changePassword: (payload) => apiClient.patch('/auth/password', payload).then((res) => res.data.user),
  revokeOtherSessions: () => apiClient.post('/auth/sessions/revoke').then((res) => res.data),

  // A 401 here simply means "not logged in".
  getCurrentUser: () =>
    apiClient.get('/auth/me', { skipUnauthorizedHandler: true }).then((res) => res.data.user),
}
