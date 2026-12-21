import { apiClient } from '../../../services/apiClient'

const PLURAL = {
  module: 'modules',
  quiz: 'quizzes',
  simulation: 'simulations',
}

const base = (entityType, id) => `/${PLURAL[entityType]}/${id}/review`

export const reviewApi = {
  queue: (signal) => apiClient.get('/reviews/queue', { signal }).then((res) => res.data.items),
  history: (entityType, id, signal) => apiClient.get(base(entityType, id), { signal }).then((res) => res.data.review),
  submit: (entityType, id, comment = '') =>
    apiClient.post(`${base(entityType, id)}/submit`, comment ? { comment } : {}).then((res) => res.data),
  approve: (entityType, id, { expectedVersion, comment = '' } = {}) =>
    apiClient
      .post(`${base(entityType, id)}/approve`, {
        ...(expectedVersion != null ? { expectedVersion } : {}),
        ...(comment ? { comment } : {}),
      })
      .then((res) => res.data),
  requestChanges: (entityType, id, { expectedVersion, comment }) =>
    apiClient
      .post(`${base(entityType, id)}/request-changes`, {
        comment,
        ...(expectedVersion != null ? { expectedVersion } : {}),
      })
      .then((res) => res.data),
  addComment: (entityType, id, body) =>
    apiClient.post(`${base(entityType, id)}/comments`, { body }).then((res) => res.data.comment),
}
