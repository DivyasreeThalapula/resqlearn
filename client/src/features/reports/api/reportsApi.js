import { apiClient } from '../../../services/apiClient'

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null),
  )

export const reportsApi = {
  teacherClasses: (params, signal) =>
    apiClient.get('/reports/teacher/classes', { params: cleanParams(params), signal }).then((r) => r.data.data),

  teacherClassReport: (classId, params, signal) =>
    apiClient
      .get(`/reports/teacher/classes/${classId}`, { params: cleanParams(params), signal })
      .then((r) => r.data.data),

  teacherStudentDetail: (classId, studentId, params, signal) =>
    apiClient
      .get(`/reports/teacher/classes/${classId}/students/${studentId}`, { params: cleanParams(params), signal })
      .then((r) => r.data.data),

  teacherClassCsvUrl: (classId, params = {}) => {
    const qs = new URLSearchParams(cleanParams(params)).toString()
    return `/api/reports/teacher/classes/${classId}/export.csv${qs ? `?${qs}` : ''}`
  },

  institutionReport: (params, signal) =>
    apiClient.get('/reports/institution', { params: cleanParams(params), signal }).then((r) => r.data.data),

  institutionCsvUrl: (params = {}) => {
    const qs = new URLSearchParams(cleanParams(params)).toString()
    return `/api/reports/institution/export.csv${qs ? `?${qs}` : ''}`
  },

  platformReport: (params, signal) =>
    apiClient.get('/reports/platform', { params: cleanParams(params), signal }).then((r) => r.data.data),

  platformCsvUrl: (params = {}) => {
    const qs = new URLSearchParams(cleanParams(params)).toString()
    return `/api/reports/platform/export.csv${qs ? `?${qs}` : ''}`
  },
}
