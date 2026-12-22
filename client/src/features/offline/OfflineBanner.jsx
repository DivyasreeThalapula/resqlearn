import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n/useI18n'
import { useOffline } from './useOffline'

/** Says when the device is offline and when progress is waiting to sync. */
export function OfflineBanner() {
  const { t } = useI18n()
  const { online, pendingCount, syncing, syncError, syncNow } = useOffline()
  if (online && !pendingCount && !syncing) return null

  return (
    <div className={`border-b text-sm ${online ? 'border-brand-200 bg-brand-50 text-brand-900' : 'border-slate-300 bg-slate-800 text-white'}`} role="status" aria-live="polite">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <p>
          {!online && t('offline.offlineBanner')}
          {online && syncing && t('offline.syncing')}
          {online && !syncing && pendingCount > 0 && (syncError ? t('offline.syncFailed') : t('offline.pending', { count: pendingCount }))}
          {!online && pendingCount > 0 && ` ${t('offline.pending', { count: pendingCount })}`}
        </p>
        <div className="flex gap-4">
          <Link to="/offline" className="min-h-11 py-2.5 font-semibold underline underline-offset-2">
            {t('offline.savedModulesTitle')}
          </Link>
          {online && pendingCount > 0 && !syncing && (
            <button type="button" onClick={() => syncNow()} className="min-h-11 font-semibold underline underline-offset-2">
              {t('offline.syncNow')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
