import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'

/**
 * Shows a temporary password exactly once, right after a reset. It is not
 * stored anywhere in the app; closing this dialog is the last chance to see it.
 */
export function TemporaryPasswordDialog({ name, email, temporaryPassword, onClose }) {
  const [copyState, setCopyState] = useState('idle') // 'idle' | 'copied' | 'failed'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(temporaryPassword)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  return (
    <Modal title={`Temporary password for ${name}`} onClose={onClose}>
      <div className="space-y-5">
        <Alert variant="info">
          This password is shown only once. Give it to {name} privately; they will choose their own password when
          they log in as <span className="font-semibold break-all">{email}</span>.
        </Alert>
        <div className="flex items-center gap-3">
          <code
            className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-lg tracking-wider text-slate-900 select-all"
            aria-label="Temporary password"
          >
            {temporaryPassword}
          </code>
          <Button variant="secondary" onClick={copy}>
            {copyState === 'copied' ? 'Copied' : 'Copy'}
          </Button>
        </div>
        {copyState === 'failed' && (
          <p className="text-sm text-red-700" role="alert">
            Couldn't copy automatically. Select the password and copy it yourself.
          </p>
        )}
        <div className="flex justify-end">
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    </Modal>
  )
}
