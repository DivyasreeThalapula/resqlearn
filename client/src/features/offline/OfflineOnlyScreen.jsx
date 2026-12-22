import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useI18n } from '../../i18n/useI18n'

/** Shown for pages that need the server while the app was opened without a connection. */
export function OfflineOnlyScreen({ onRetry }) {
  const { t } = useI18n()
  return (
    <div className="flex min-h-svh items-center justify-center px-6">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('offline.savedModulesTitle')}</h1>
        <p className="text-sm text-slate-600">{t('offline.notSaved')}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/offline" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700">
            {t('offline.savedModulesTitle')}
          </Link>
          <Button variant="secondary" onClick={onRetry}>
            {t('offline.syncNow')}
          </Button>
        </div>
      </div>
    </div>
  )
}
