import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { useI18n } from '../../i18n/useI18n'
import { isOfflineStorageAvailable } from './offlineStore'
import { useOffline } from './useOffline'

/** "Save for offline" on a module page (learners). */
export function SaveOfflineButton({ moduleId }) {
  const { t } = useI18n()
  const { online, saveModule, removeModule, isModuleSaved } = useOffline()
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    isModuleSaved(moduleId).then((value) => !cancelled && setSaved(value))
    return () => {
      cancelled = true
    }
  }, [moduleId, isModuleSaved])

  if (!isOfflineStorageAvailable()) return null

  const toggle = async () => {
    setBusy(true)
    setError('')
    try {
      if (saved) await removeModule(moduleId)
      else await saveModule(moduleId)
      setSaved(!saved)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <Button
        variant={saved ? 'soft' : 'secondary'}
        icon={saved ? 'check' : 'download'}
        onClick={toggle}
        isLoading={busy}
        loadingText={t('offline.savingModule')}
        disabled={!saved && !online}
        className="w-full whitespace-normal"
      >
        {saved ? `${t('offline.savedModule')} · ${t('offline.removeModule')}` : t('offline.saveModule')}
      </Button>
      {saved && <p className="mt-1.5 text-xs text-slate-500">{t('offline.savedHint')}</p>}
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  )
}
