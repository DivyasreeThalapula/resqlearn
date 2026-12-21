import { apiClient } from './apiClient'

export const assignmentsApi = {
  list: (params) => apiClient.get('/assignments', { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post('/assignments', payload).then((r) => r.data.data),
}
