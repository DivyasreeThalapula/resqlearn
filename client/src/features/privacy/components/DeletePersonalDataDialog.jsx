import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { TextField } from '../../../components/ui/TextField'

/** Irreversible, so the admin types the person's email to confirm. */
export function DeletePersonalDataDialog({ member, onConfirm, onClose }) {
  const [confirmEmail, setConfirmEmail] = useState('')
  const [error, setError] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const matches = confirmEmail.trim().toLowerCase() === member.email.toLowerCase()

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setIsWorking(true)
    try {
      await onConfirm(confirmEmail.trim())
    } catch (err) {
      setError(err.message)
      setIsWorking(false)
    }
  }

  return (
    <Modal title={`Delete ${member.name}'s personal data?`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        <div className="space-y-2 text-sm text-slate-600">
          <p>This cannot be undone. Their name, email and password are removed and they are signed out everywhere.</p>
          <p>
            Their finished quiz results and learning progress are kept only as anonymised statistics. Download their data
            first if it is needed.
          </p>
        </div>
        {error && <Alert variant="error">{error}</Alert>}
        <TextField
          label={`Type ${member.email} to confirm`}
          value={confirmEmail}
          onChange={(event) => setConfirmEmail(event.target.value)}
          autoComplete="off"
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={isWorking}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={!matches} isLoading={isWorking}>
            Delete personal data
          </Button>
        </div>
      </form>
    </Modal>
  )
}
