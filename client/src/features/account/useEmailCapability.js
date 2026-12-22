import { useEffect, useState } from 'react'
import { authApi } from '../auth/api/authApi'

/**
 * Whether the server can send email (a provider is configured, decision D8).
 * null while unknown. Pages offer email-based actions only when it's true.
 * Pass `active: false` to skip asking (the answer then stays null).
 */
export function useEmailCapability({ active = true } = {}) {
  const [emailEnabled, setEmailEnabled] = useState(null)
  useEffect(() => {
    if (!active) return undefined
    let cancelled = false
    authApi
      .capabilities()
      .then((caps) => !cancelled && setEmailEnabled(Boolean(caps?.email)))
      .catch(() => !cancelled && setEmailEnabled(false))
    return () => {
      cancelled = true
    }
  }, [active])
  return emailEnabled
}
