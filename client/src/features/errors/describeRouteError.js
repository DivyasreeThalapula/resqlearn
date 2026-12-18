import { isRouteErrorResponse } from 'react-router-dom'
import { isStaleBuildError } from './staleBuild'

/**
 * Turns whatever a route threw into what the error screen shows. Technical
 * details (the error message) are only included in development, never a stack.
 */
export function describeRouteError(error, { isDev = false } = {}) {
  if (isRouteErrorResponse(error) && error.status === 404) {
    return {
      kind: 'notFound',
      title: 'Page not found',
      message: "The page you're looking for doesn't exist.",
      detail: null,
    }
  }

  if (isStaleBuildError(error)) {
    return {
      kind: 'staleBuild',
      title: 'A new version of ResQLearn is available',
      message: 'Reload the page to get the latest version.',
      detail: null,
    }
  }

  let detail = null
  if (isDev) {
    detail = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : String(error?.message ?? error)
  }

  return {
    kind: 'crash',
    title: 'Something went wrong',
    message: 'This page ran into a problem. Reloading usually fixes it. If it keeps happening, tell your administrator.',
    detail,
  }
}
