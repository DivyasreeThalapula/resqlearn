import { useI18n } from '../../i18n/useI18n'
import { useOffline } from './useOffline'

/**
 * Quizzes and simulations are marked on the server, so they need a
 * connection. Renders a notice when offline; `children(online)` lets the page
 * disable its submit buttons.
 */
export function RequiresConnection({ children }) {
  const { t } = useI18n()
  const { online } = useOffline()
  return (
    <>
      {!online && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {t('offline.requiresConnection')}
        </p>
      )}
      {children?.(online)}
    </>
  )
}
