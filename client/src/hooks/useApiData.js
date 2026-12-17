import { useCallback, useEffect, useMemo, useState } from 'react'

/**
 * Loads data with `load(signal)` and reloads whenever `load` changes (wrap it
 * in useCallback with its parameters as dependencies). An outdated request is
 * cancelled when a newer one starts, so a slow old search can't overwrite a
 * newer result.
 *
 * Returns { data, error, isLoading, reload }. While reloading, the previous
 * data stays visible.
 */
export function useApiData(load) {
  const [version, setVersion] = useState(0)
  const request = useMemo(() => ({ load, version }), [load, version])
  const [result, setResult] = useState({ request: null, data: undefined, error: null })

  useEffect(() => {
    const controller = new AbortController()
    request.load(controller.signal).then(
      (data) => setResult({ request, data, error: null }),
      (error) => {
        if (!controller.signal.aborted) setResult((previous) => ({ request, data: previous.data, error }))
      },
    )
    return () => controller.abort()
  }, [request])

  const reload = useCallback(() => setVersion((current) => current + 1), [])
  const isLoading = result.request !== request

  return { data: result.data, error: isLoading ? null : result.error, isLoading, reload }
}
