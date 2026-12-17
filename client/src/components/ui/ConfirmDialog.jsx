import { useState } from 'react'
import { Alert } from './Alert'
import { Button } from './Button'
import { Modal } from './Modal'

/** Asks before a risky action. `onConfirm` may return a promise; errors are shown in the dialog. */
export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose, danger = true }) {
  const [isWorking, setIsWorking] = useState(false)
  const [error, setError] = useState('')

  const handleConfirm = async () => {
    setIsWorking(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (err) {
      setError(err.message)
      setIsWorking(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-5">
        <p className="text-sm text-slate-600">{message}</p>
        {error && <Alert variant="error">{error}</Alert>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={isWorking}>
            Cancel
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={handleConfirm}
            isLoading={isWorking}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
