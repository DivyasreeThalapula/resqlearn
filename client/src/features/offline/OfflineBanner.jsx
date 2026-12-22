import { Link } from 'react-router-dom'
import { Icon } from '../../components/ui/Icon'
import { useI18n } from '../../i18n/useI18n'
import { useOffline } from './useOffline'

/** Says when the device is offline and when progress is waiting to sync. */
export function OfflineBanner() {
  const { t } = useI18n()
  const { online, pendingCount, syncing, syncError, syncNow } = useOffline()
  if (online && !pendingCount && !syncing) return null

  return (
    <div className={`border-b text-sm ${online ? 'border-brand-200 bg-brand-50 text-brand-900' : 'border-slate-700 bg-slate-800 text-white'}`} role="status" aria-live="polite">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 sm:px-6 lg:px-10">
        <p className="flex items-center gap-2 font-semibold">
          <Icon name={online ? 'refresh' : 'wifiOff'} className="size-4.5" />
          {!online && t('offline.offlineBanner')}
          {online && syncing && t('offline.syncing')}
          {online && !syncing && pendingCount > 0 && (syncError ? t('offline.syncFailed') : t('offline.pending', { count: pendingCount }))}
          {!online && pendingCount > 0 && ` ${t('offline.pending', { count: pendingCount })}`}
        </p>
        <div className="flex gap-4">
          <Link to="/offline" className="inline-flex min-h-11 items-center font-bold underline underline-offset-2 hover:no-underline">
            {t('offline.savedModulesTitle')}
          </Link>
          {online && pendingCount > 0 && !syncing && (
            <button type="button" onClick={() => syncNow()} className="min-h-11 font-bold underline underline-offset-2 hover:no-underline">
              {t('offline.syncNow')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
