import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/ui/EmptyState'
import { useAuth } from '../features/auth/useAuth'
import { listSavedModules } from '../features/offline/offlineStore'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../i18n/useI18n'

/** Modules saved on this device for the signed-in user. Works without a connection. */
export function OfflineModulesPage() {
  const { t } = useI18n()
  useDocumentTitle(t('offline.savedModulesTitle'))
  const { user } = useAuth()
  const [modules, setModules] = useState(null)

  useEffect(() => {
    let cancelled = false
    listSavedModules(user.id)
      .then((list) => !cancelled && setModules(list))
      .catch(() => !cancelled && setModules([]))
    return () => {
      cancelled = true
    }
  }, [user.id])

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{t('offline.savedModulesTitle')}</h1>
      {modules && modules.length === 0 && <EmptyState illustration="offline" title={t('offline.savedModulesTitle')} message={t('offline.savedModulesEmpty')} />}
      <ul className="grid gap-4 sm:grid-cols-2">
        {(modules ?? []).map((module) => (
          <li key={module.id} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <Link to={`/offline/${module.id}`} className="text-lg font-extrabold text-brand-700 hover:text-brand-800">
              {module.title}
            </Link>
            <p className="mt-1 text-sm text-slate-600">{module.description}</p>
            <p className="mt-2 text-xs text-slate-500">
              {t('offline.savedOn', { date: new Date(module.savedAt).toLocaleDateString() })}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
