import { apiClient } from '../../../services/apiClient'

export const authApi = {
  register: (data) => apiClient.post('/auth/register', data).then((res) => res.data.user),

  // A 401 here means "wrong credentials", not "session expired".
  login: (credentials) =>
    apiClient
      .post('/auth/login', credentials, { skipUnauthorizedHandler: true })
      .then((res) => res.data.user),

  logout: () => apiClient.post('/auth/logout'),

  // A 401 here simply means "not logged in".
  getCurrentUser: () =>
    apiClient.get('/auth/me', { skipUnauthorizedHandler: true }).then((res) => res.data.user),
}
