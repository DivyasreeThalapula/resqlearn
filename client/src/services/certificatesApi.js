import { apiClient } from './apiClient'

export const certificatesApi = {
  mine: () => apiClient.get('/certificates/me').then((r) => r.data.data),
  staffList: () => apiClient.get('/certificates').then((r) => r.data.data),
  verify: (code) =>
    apiClient
      .get(`/certificates/verify/${encodeURIComponent(code.trim().toUpperCase())}`, {
        skipUnauthorizedHandler: true,
      })
      .then((r) => r.data.data),
}
