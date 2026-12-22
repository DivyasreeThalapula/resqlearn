import axios from 'axios'

/**
 * The single HTTP client for the ResQLearn API.
 * - Relative base URL: in development Vite proxies /api to the Express server.
 * - withCredentials: lets the browser send the HTTP-only auth cookie.
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

/** A consistent error shape for every failed API call. */
export class ApiRequestError extends Error {
  constructor(message, { status = 0, details = [], code = null, requestId = null } = {}) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.details = details
    this.code = code // machine-readable reason from the API, e.g. 'PASSWORD_CHANGE_REQUIRED'
    this.requestId = requestId // matches the API's X-Request-Id header and logs
  }

  /** Server validation errors as { fieldName: message }, first message per field. */
  get fieldErrors() {
    const errors = {}
    for (const { field, message } of this.details) {
      if (field && !errors[field]) errors[field] = message
    }
    return errors
  }
}

let onUnauthorized = null

/**
 * Registers what to do when a request comes back 401 (session missing or
 * expired). The auth provider uses this to sign the user out locally.
 * Returns a function that unregisters the handler.
 */
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler
  return () => {
    if (onUnauthorized === handler) onUnauthorized = null
  }
}

let onPasswordChangeRequired = null

/**
 * Registers what to do when the API says the user must change their password
 * before doing anything else (403 PASSWORD_CHANGE_REQUIRED).
 */
export const setPasswordChangeRequiredHandler = (handler) => {
  onPasswordChangeRequired = handler
  return () => {
    if (onPasswordChangeRequired === handler) onPasswordChangeRequired = null
  }
}

export const PASSWORD_CHANGE_REQUIRED = 'PASSWORD_CHANGE_REQUIRED'

let onMfaSetupRequired = null

/** Registers what to do when the API says two-step verification must be set up first (403 MFA_SETUP_REQUIRED). */
export const setMfaSetupRequiredHandler = (handler) => {
  onMfaSetupRequired = handler
  return () => {
    if (onMfaSetupRequired === handler) onMfaSetupRequired = null
  }
}

export const MFA_SETUP_REQUIRED = 'MFA_SETUP_REQUIRED'

const UNREACHABLE_MESSAGE = "Can't reach the server. Check your connection and try again."

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // A request cancelled on purpose (e.g. an outdated search) is not an error to show.
    if (axios.isCancel(error)) return Promise.reject(error)

    if (!error.response) {
      const message =
        error.code === 'ECONNABORTED'
          ? 'The server took too long to respond. Please try again.'
          : UNREACHABLE_MESSAGE
      return Promise.reject(new ApiRequestError(message))
    }

    const { status, data } = error.response

    // 502/503/504 without our JSON body come from a proxy or gateway, which
    // means the API itself is down or unreachable.
    if (status >= 502 && status <= 504 && !data?.message) {
      return Promise.reject(new ApiRequestError(UNREACHABLE_MESSAGE, { status }))
    }
    // Requests that expect a 401 as a normal answer (e.g. "who am I?") opt out.
    if (status === 401 && !error.config?.skipUnauthorizedHandler) {
      onUnauthorized?.()
    }
    if (status === 403 && data?.code === PASSWORD_CHANGE_REQUIRED) {
      onPasswordChangeRequired?.()
    }
    if (status === 403 && data?.code === MFA_SETUP_REQUIRED) {
      onMfaSetupRequired?.()
    }

    const requestId = typeof data?.requestId === 'string' ? data.requestId : null
    let message = data?.message || 'Something went wrong. Please try again.'
    // For server errors, give the user a reference they can quote to an administrator.
    if (status >= 500 && requestId) message = `${message} (Reference: ${requestId})`

    return Promise.reject(
      new ApiRequestError(message, {
        status,
        details: Array.isArray(data?.details) ? data.details : [],
        code: typeof data?.code === 'string' ? data.code : null,
        requestId,
      }),
    )
  },
)
