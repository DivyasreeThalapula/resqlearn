import { apiClient } from '../../../services/apiClient'

// Leaves out empty filters so URLs stay clean (?search=&status= is not sent).
const cleanParams = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value != null))

const data = (res) => res.data

export const institutionsApi = {
  list: (params, signal) => apiClient.get('/institutions', { params: cleanParams(params), signal }).then(data),
  platformStats: (signal) => apiClient.get('/institutions/stats', { signal }).then((res) => res.data.stats),
  create: (payload) => apiClient.post('/institutions', payload).then(data),

  get: (id, signal) => apiClient.get(`/institutions/${id}`, { signal }).then((res) => res.data.institution),
  update: (id, payload) => apiClient.patch(`/institutions/${id}`, payload).then((res) => res.data.institution),
  setStatus: (id, isActive) =>
    apiClient.patch(`/institutions/${id}/status`, { isActive }).then((res) => res.data.institution),
  stats: (id, signal) => apiClient.get(`/institutions/${id}/stats`, { signal }).then((res) => res.data.stats),

  // kind: 'admins' | 'teachers' | 'students'
  listMembers: (id, kind, params, signal) =>
    apiClient.get(`/institutions/${id}/${kind}`, { params: cleanParams(params), signal }).then(data),
  createMember: (id, kind, payload) =>
    apiClient.post(`/institutions/${id}/${kind}`, payload).then((res) => res.data.user),
  updateMember: (id, kind, userId, payload) =>
    apiClient.patch(`/institutions/${id}/${kind}/${userId}`, payload).then((res) => res.data.user),
  // Resolves to { user, temporaryPassword }. The temporary password is shown once and never stored.
  resetMemberPassword: (id, kind, userId) =>
    apiClient.post(`/institutions/${id}/${kind}/${userId}/reset-password`).then(({ data: body }) => ({
      user: body.user,
      temporaryPassword: body.temporaryPassword,
    })),
}
