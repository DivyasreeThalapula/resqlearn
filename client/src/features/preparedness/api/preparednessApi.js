import { apiClient } from '../../../services/apiClient'

export const preparednessApi = {
  listDrills: (params, signal) => apiClient.get('/preparedness/drills', { params, signal }).then((r) => r.data),
  exportDrillsCsvUrl: () => '/api/preparedness/drills/export.csv',
  openFollowUps: (signal) => apiClient.get('/preparedness/drills/follow-ups/open', { signal }).then((r) => r.data.items),
  createDrill: (body) => apiClient.post('/preparedness/drills', body).then((r) => r.data.drill),
  recordDrillResult: (drillId, body) =>
    apiClient.post(`/preparedness/drills/${drillId}/results`, body).then((r) => r.data.drill),
  updateFollowUp: (drillId, actionId, status) =>
    apiClient.patch(`/preparedness/drills/${drillId}/follow-ups/${actionId}`, { status }).then((r) => r.data.drill),
  addClassNote: (drillId, body) =>
    apiClient.post(`/preparedness/drills/${drillId}/notes`, body).then((r) => r.data.drill),

  getTemplate: (signal) => apiClient.get('/preparedness/checklist/template', { signal }).then((r) => r.data.template),
  upsertTemplate: (body) => apiClient.put('/preparedness/checklist/template', body).then((r) => r.data.template),
  listAssessments: (signal) =>
    apiClient.get('/preparedness/checklist/assessments', { signal }).then((r) => r.data.assessments),
  createAssessment: (body) =>
    apiClient.post('/preparedness/checklist/assessments', body).then((r) => r.data.assessment),
  updateAssessmentItem: (assessmentId, body) =>
    apiClient.patch(`/preparedness/checklist/assessments/${assessmentId}/items`, body).then((r) => r.data.assessment),

  getEmergencyInfo: (signal) =>
    apiClient.get('/preparedness/emergency-info', { signal }).then((r) => r.data.emergencyInfo),
  updateEmergencyInfo: (body) =>
    apiClient.put('/preparedness/emergency-info', body).then((r) => r.data.emergencyInfo),
}
