import { apiClient } from '../../../services/apiClient'

const cleanParams = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value != null))

const s = (simulationId) => `/simulations/${simulationId}`

export const simulationsApi = {
  // Simulations
  list: (params, signal) => apiClient.get('/simulations', { params: cleanParams(params), signal }).then((res) => res.data),
  get: (simulationId, signal) => apiClient.get(s(simulationId), { signal }).then((res) => res.data.simulation),
  create: (payload) => apiClient.post('/simulations', payload).then((res) => res.data.simulation),
  update: (simulationId, payload) => apiClient.patch(s(simulationId), payload).then((res) => res.data.simulation),
  setStatus: (simulationId, status) => apiClient.patch(`${s(simulationId)}/status`, { status }).then((res) => res.data.simulation),
  remove: (simulationId) => apiClient.delete(s(simulationId)),

  // Scenario (managers only)
  getScenario: (simulationId, signal) => apiClient.get(`${s(simulationId)}/scenes`, { signal }).then((res) => res.data.scenario),
  saveScenario: (simulationId, payload) => apiClient.put(`${s(simulationId)}/scenes`, payload).then((res) => res.data),

  // Runs
  start: (simulationId) => apiClient.post(`${s(simulationId)}/runs`).then((res) => res.data.run),
  myRunsForSimulation: (simulationId, signal) =>
    apiClient.get(`${s(simulationId)}/runs`, { signal }).then((res) => res.data.runs),
  results: (simulationId, params, signal) =>
    apiClient.get(`${s(simulationId)}/results`, { params: cleanParams(params), signal }).then((res) => res.data),
  myRuns: (params, signal) => apiClient.get('/simulation-runs', { params: cleanParams(params), signal }).then((res) => res.data),
  run: (runId, signal) => apiClient.get(`/simulation-runs/${runId}`, { signal }).then((res) => res.data.run),
  choose: (runId, choiceId, revision) =>
    apiClient.post(`/simulation-runs/${runId}/choices`, { choiceId, revision }).then((res) => res.data.run),
}
