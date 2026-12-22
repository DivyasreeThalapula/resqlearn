import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n/useI18n'

/**
 * "Install app": shown only when the browser offers installation (Chrome,
 * Edge, Android). Elsewhere (e.g. iPhone Safari) people use the browser's own
 * "Add to Home Screen"; the manifest and icons make that work too.
 */
export function InstallAppButton() {
  const { t } = useI18n()
  const [promptEvent, setPromptEvent] = useState(null)

  useEffect(() => {
    const capture = (event) => {
      event.preventDefault()
      setPromptEvent(event)
    }
    const installed = () => setPromptEvent(null)
    window.addEventListener('beforeinstallprompt', capture)
    window.addEventListener('appinstalled', installed)
    return () => {
      window.removeEventListener('beforeinstallprompt', capture)
      window.removeEventListener('appinstalled', installed)
    }
  }, [])

  if (!promptEvent) return null
  return (
    <button
      type="button"
      onClick={async () => {
        promptEvent.prompt()
        await promptEvent.userChoice.catch(() => null)
        setPromptEvent(null)
      }}
      className="hidden min-h-11 rounded-lg px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50 sm:inline-flex sm:items-center"
    >
      {t('offline.installApp')}
    </button>
  )
}
