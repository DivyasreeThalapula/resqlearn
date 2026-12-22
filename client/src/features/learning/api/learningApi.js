import { apiClient } from '../../../services/apiClient'

const cleanParams = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value != null))

const base = (moduleId) => `/modules/${moduleId}`

export const learningApi = {
  // Modules
  list: (params, signal) => apiClient.get('/modules', { params: cleanParams(params), signal }).then((res) => res.data),
  get: (moduleId, signal) => apiClient.get(base(moduleId), { signal }).then((res) => res.data.module),
  create: (payload) => apiClient.post('/modules', payload).then((res) => res.data.module),
  update: (moduleId, payload) => apiClient.patch(base(moduleId), payload).then((res) => res.data.module),
  setStatus: (moduleId, status) =>
    apiClient.patch(`${base(moduleId)}/status`, { status }).then((res) => res.data.module),
  remove: (moduleId) => apiClient.delete(base(moduleId)),

  // Lessons
  lessons: (moduleId, signal) => apiClient.get(`${base(moduleId)}/lessons`, { signal }).then((res) => res.data.lessons),
  lesson: (moduleId, lessonId, signal) =>
    apiClient.get(`${base(moduleId)}/lessons/${lessonId}`, { signal }).then((res) => res.data.lesson),
  addLesson: (moduleId, payload) =>
    apiClient.post(`${base(moduleId)}/lessons`, payload).then((res) => res.data.lesson),
  updateLesson: (moduleId, lessonId, payload) =>
    apiClient.patch(`${base(moduleId)}/lessons/${lessonId}`, payload).then((res) => res.data.lesson),
  deleteLesson: (moduleId, lessonId) => apiClient.delete(`${base(moduleId)}/lessons/${lessonId}`),
  reorderLessons: (moduleId, lessonIds) =>
    apiClient.put(`${base(moduleId)}/lessons/order`, { lessonIds }).then((res) => res.data.lessons),

  // The logged-in learner's own progress
  progress: (moduleId, signal) =>
    apiClient.get(`${base(moduleId)}/progress`, { signal }).then((res) => res.data.progress),
  setLessonCompleted: (moduleId, lessonId, completed) =>
    apiClient[completed ? 'post' : 'delete'](`${base(moduleId)}/progress/lessons/${lessonId}`).then(
      (res) => res.data.progress,
    ),
  setLastLesson: (moduleId, lessonId) =>
    apiClient.put(`${base(moduleId)}/progress/last-lesson`, { lessonId }).then((res) => res.data.progress),
  myProgress: (signal) => apiClient.get('/progress', { signal }).then((res) => res.data.progress),

  // Offline reading (issue #15): the module, its lessons' text and progress in one response.
  offlineBundle: (moduleId) => apiClient.get(`${base(moduleId)}/offline`).then((res) => res.data.bundle),
}
