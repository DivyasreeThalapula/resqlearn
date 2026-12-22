import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/TextField'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n/useI18n'
import { authApi } from '../auth/api/authApi'
import { useAuth } from '../auth/useAuth'
import { RecoveryCodesPanel } from './RecoveryCodesPanel'

/** Profile section for administrators: turn two-step verification on or off, and renew recovery codes. */
export function TwoStepSection() {
  const { t } = useI18n()
  const { user, updateUser } = useAuth()
  const loadStatus = useCallback(() => authApi.mfaStatus(), [])
  const { data: status, reload } = useApiData(loadStatus)
  const [dialog, setDialog] = useState(null) // 'disable' | 'codes'
  const [form, setForm] = useState({ password: '', code: '' })
  const [error, setError] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const [newCodes, setNewCodes] = useState(null)
  const enabled = Boolean(user.security?.mfaEnabled)

  const close = () => {
    setDialog(null)
    setForm({ password: '', code: '' })
    setError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setIsWorking(true)
    try {
      if (dialog === 'disable') {
        const result = await authApi.mfaDisable({ password: form.password, code: form.code.trim() })
        updateUser(result.user)
      } else {
        const result = await authApi.mfaRecoveryCodes(form.code.trim())
        setNewCodes(result.recoveryCodes)
      }
      close()
      reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setIsWorking(false)
    }
  }

  if (newCodes) return <RecoveryCodesPanel codes={newCodes} onDone={() => setNewCodes(null)} />

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-700">
        {enabled
          ? t('mfa.profileOn', {
              date: status?.enabledAt ? new Date(status.enabledAt).toLocaleDateString() : '…',
              count: status?.recoveryCodesRemaining ?? '…',
            })
          : t('mfa.profileOff')}
      </p>
      {user.security?.mfaRequired && <p className="text-sm text-slate-500">{t('mfa.requiredNote')}</p>}
      <div className="flex flex-wrap gap-3">
        {!enabled && (
          <Link to="/mfa/setup" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700">
            {t('mfa.turnOn')}
          </Link>
        )}
        {enabled && (
          <Button variant="secondary" onClick={() => setDialog('codes')}>
            {t('mfa.newCodes')}
          </Button>
        )}
        {enabled && !user.security?.mfaRequired && (
          <Button variant="danger" onClick={() => setDialog('disable')}>
            {t('mfa.turnOff')}
          </Button>
        )}
      </div>

      {dialog && (
        <Modal title={dialog === 'disable' ? t('mfa.turnOffTitle') : t('mfa.newCodes')} onClose={close}>
          <form onSubmit={submit} noValidate className="space-y-5">
            <p className="text-sm text-slate-600">{dialog === 'disable' ? t('mfa.turnOffIntro') : t('mfa.newCodesIntro')}</p>
            {error && <Alert variant="error">{error}</Alert>}
            {dialog === 'disable' && (
              <TextField
                label={t('mfa.password')}
                name="password"
                type="password"
                autoComplete="current-password"
                value={form.password}
                onChange={(event) => setForm((f) => ({ ...f, password: event.target.value }))}
              />
            )}
            <TextField
              label={t('mfa.code')}
              name="code"
              value={form.code}
              onChange={(event) => setForm((f) => ({ ...f, code: event.target.value }))}
              autoComplete="one-time-code"
              inputMode="numeric"
              maxLength={6}
            />
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={close} disabled={isWorking}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" variant={dialog === 'disable' ? 'danger' : 'primary'} isLoading={isWorking}>
                {dialog === 'disable' ? t('mfa.turnOff') : t('mfa.newCodes')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
