import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { institutionsApi } from '../api/institutionsApi'

/** Super admin only: deactivate (with confirmation) or reactivate an institution. */
export function InstitutionStatusButton({ institution, onChanged }) {
  const [isConfirming, setIsConfirming] = useState(false)
  const [isWorking, setIsWorking] = useState(false)

  const setActive = async (isActive) => onChanged(await institutionsApi.setStatus(institution.id, isActive))

  if (!institution.isActive) {
    return (
      <Button
        isLoading={isWorking}
        onClick={async () => {
          setIsWorking(true)
          try {
            await setActive(true)
          } finally {
            setIsWorking(false)
          }
        }}
      >
        Activate
      </Button>
    )
  }

  return (
    <>
      <Button variant="secondary" className="text-red-700" onClick={() => setIsConfirming(true)}>
        Deactivate
      </Button>
      {isConfirming && (
        <ConfirmDialog
          title={`Deactivate ${institution.name}?`}
          message="Its administrators, teachers and students will lose access to institution features until it is reactivated. No data is deleted."
          confirmLabel="Deactivate institution"
          onConfirm={() => setActive(false)}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </>
  )
}
