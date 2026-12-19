import { apiClient } from '../../../services/apiClient'

/** Saves a JSON download in the browser. */
const saveDownload = (res, fallbackName) => {
  const disposition = res.headers?.['content-disposition'] ?? ''
  const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName
  const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const privacyApi = {
  acceptNotice: (version) => apiClient.post('/privacy/notice/accept', { version }).then((res) => res.data.user),
  downloadMyData: () => apiClient.get('/privacy/my-data').then((res) => saveDownload(res, 'resqlearn-my-data.json')),

  // Admins. kind: 'admins' | 'teachers' | 'students'
  downloadMemberData: (institutionId, kind, userId) =>
    apiClient
      .get(`/institutions/${institutionId}/${kind}/${userId}/export`)
      .then((res) => saveDownload(res, `resqlearn-data-${userId}.json`)),
  anonymiseMember: (institutionId, kind, userId, confirmEmail) =>
    apiClient.post(`/institutions/${institutionId}/${kind}/${userId}/anonymise`, { confirmEmail }).then((res) => res.data),
  setStudentConsent: (institutionId, userId, payload) =>
    apiClient.put(`/institutions/${institutionId}/students/${userId}/consent`, payload).then((res) => res.data.user),
}
