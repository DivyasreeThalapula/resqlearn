import { useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Select } from '../../components/ui/Select'
import { useI18n } from '../../i18n/useI18n'
import { SUPPORTED_LANGUAGES } from '../../i18n/languages'
import { authApi } from '../auth/api/authApi'
import { useAuth } from '../auth/useAuth'

/** Interface language and data saver, saved on the account. */
export function PreferencesSection() {
  const { t, language, setLanguage } = useI18n()
  const { user, updateUser } = useAuth()
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const dataSaver = Boolean(user.preferences?.dataSaver)

  const run = async (work) => {
    setError('')
    setSaved(false)
    try {
      await work()
      setSaved(true)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="space-y-5">
      {error && <Alert variant="error">{error}</Alert>}
      <div>
        <Select
          label={t('settings.language')}
          value={language}
          options={SUPPORTED_LANGUAGES.map((l) => ({ value: l.code, label: l.nativeName }))}
          onChange={(event) => run(() => setLanguage(event.target.value))}
        />
        <p className="mt-1.5 text-sm text-slate-500">{t('settings.languageNote')}</p>
      </div>
      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input
          type="checkbox"
          className="mt-0.5 size-5 rounded border-slate-300"
          checked={dataSaver}
          onChange={(event) => run(async () => updateUser(await authApi.updatePreferences({ dataSaver: event.target.checked })))}
        />
        <span>
          <span className="font-medium text-slate-900">{t('settings.dataSaver')}</span>
          <span className="block text-slate-500">{t('settings.dataSaverHelp')}</span>
        </span>
      </label>
      <p className="text-sm text-emerald-700" role="status">
        {saved ? t('settings.saved') : ''}
      </p>
    </div>
  )
}
