import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { TextField } from '../../../components/ui/TextField'
import { AGE_GROUP_OPTIONS } from '../constants'


/** Records a student's age group and, if they may be under 18, a parent's or guardian's consent. */
export function StudentConsentDialog({ member, onSave, onClose }) {
  const [ageGroup, setAgeGroup] = useState(member.privacy?.ageGroup ?? 'unknown')
  const [guardianConsent, setGuardianConsent] = useState(member.privacy?.guardianConsent === 'given')
  const [reference, setReference] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const mayBeMinor = ageGroup !== '18_or_over'

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSaving(true)
    try {
      await onSave({
        ageGroup,
        guardianConsent: mayBeMinor && guardianConsent,
        ...(mayBeMinor && guardianConsent && reference.trim() && { reference: reference.trim() }),
      })
    } catch (err) {
      setError(err.message)
      setIsSaving(false)
    }
  }

  return (
    <Modal title={`Consent for ${member.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        {error && <Alert variant="error">{error}</Alert>}
        <Select label="Age group" options={AGE_GROUP_OPTIONS} value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} />
        {mayBeMinor && (
          <>
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input
                type="checkbox"
                className="mt-0.5 size-4 rounded border-slate-300"
                checked={guardianConsent}
                onChange={(e) => setGuardianConsent(e.target.checked)}
              />
              A parent or guardian has given consent, and the school keeps the evidence.
            </label>
            {guardianConsent && (
              <TextField
                label="Evidence reference (optional)"
                hint="For example a form number. Don't enter the parent's name or contact details."
                value={reference}
                maxLength={100}
                onChange={(e) => setReference(e.target.value)}
              />
            )}
          </>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSaving}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  )
}
