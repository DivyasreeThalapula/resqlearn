import { useState } from 'react'
import { Icon } from '../../components/ui/Icon'
import { useI18n } from '../../i18n/useI18n'
import { authApi } from '../auth/api/authApi'
import { useAuth } from '../auth/useAuth'
import { useEmailCapability } from './useEmailCapability'

/**
 * Reminds people who signed up themselves to confirm their email address.
 * Hidden while the server can't send email (no provider yet, decision D8).
 */
export function EmailVerificationBanner() {
  const { t } = useI18n()
  const { user } = useAuth()
  const [state, setState] = useState({ kind: 'idle' })
  const pending = Boolean(user?.security?.emailVerificationPending)
  const emailEnabled = useEmailCapability({ active: pending })
  if (!pending || emailEnabled !== true) return null

  const resend = async () => {
    setState({ kind: 'sending' })
    try {
      await authApi.resendVerification()
      setState({ kind: 'sent' })
    } catch (err) {
      setState({ kind: 'error', message: err.message })
    }
  }

  return (
    <div className="border-b border-alert-200 bg-alert-50 text-sm text-alert-900" role="status">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 sm:px-6 lg:px-10">
        <p className="flex items-center gap-2 font-semibold">
          <Icon name="info" className="size-4.5 text-alert-700" />{state.kind === 'sent' ? t('emailBanner.sent') : state.kind === 'error' ? state.message : t('emailBanner.message')}</p>
        {state.kind !== 'sent' && (
          <button
            type="button"
            onClick={resend}
            disabled={state.kind === 'sending'}
            className="min-h-11 font-bold underline underline-offset-2 hover:no-underline disabled:opacity-60"
          >
            {state.kind === 'sending' ? t('emailBanner.sending') : t('emailBanner.resend')}
          </button>
        )}
      </div>
    </div>
  )
}
