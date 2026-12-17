import { apiClient } from '../../../services/apiClient'

const cleanParams = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value != null))

const q = (quizId) => `/quizzes/${quizId}`

export const quizzesApi = {
  // Quizzes
  list: (params, signal) => apiClient.get('/quizzes', { params: cleanParams(params), signal }).then((res) => res.data),
  get: (quizId, signal) => apiClient.get(q(quizId), { signal }).then((res) => res.data.quiz),
  create: (payload) => apiClient.post('/quizzes', payload).then((res) => res.data.quiz),
  update: (quizId, payload) => apiClient.patch(q(quizId), payload).then((res) => res.data.quiz),
  setStatus: (quizId, status) => apiClient.patch(`${q(quizId)}/status`, { status }).then((res) => res.data.quiz),
  remove: (quizId) => apiClient.delete(q(quizId)),

  // Questions (managers only)
  questions: (quizId, signal) => apiClient.get(`${q(quizId)}/questions`, { signal }).then((res) => res.data.questions),
  addQuestion: (quizId, payload) => apiClient.post(`${q(quizId)}/questions`, payload).then((res) => res.data),
  updateQuestion: (quizId, questionId, payload) =>
    apiClient.patch(`${q(quizId)}/questions/${questionId}`, payload).then((res) => res.data),
  deleteQuestion: (quizId, questionId) => apiClient.delete(`${q(quizId)}/questions/${questionId}`).then((res) => res.data),
  reorderQuestions: (quizId, questionIds) =>
    apiClient.put(`${q(quizId)}/questions/order`, { questionIds }).then((res) => res.data.questions),

  // Attempts
  start: (quizId) => apiClient.post(`${q(quizId)}/attempts`).then((res) => res.data.attempt),
  myAttemptsForQuiz: (quizId, signal) => apiClient.get(`${q(quizId)}/attempts`, { signal }).then((res) => res.data.attempts),
  results: (quizId, params, signal) =>
    apiClient.get(`${q(quizId)}/results`, { params: cleanParams(params), signal }).then((res) => res.data),
  myAttempts: (params, signal) => apiClient.get('/quiz-attempts', { params: cleanParams(params), signal }).then((res) => res.data),
  attempt: (attemptId, signal) => apiClient.get(`/quiz-attempts/${attemptId}`, { signal }).then((res) => res.data.attempt),
  saveAnswer: (attemptId, questionId, optionId) =>
    apiClient.put(`/quiz-attempts/${attemptId}/answers`, { questionId, optionId }).then((res) => res.data.answers),
  submit: (attemptId) => apiClient.post(`/quiz-attempts/${attemptId}/submit`).then((res) => res.data.attempt),
}
