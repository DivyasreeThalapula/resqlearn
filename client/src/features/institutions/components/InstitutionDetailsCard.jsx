import { useState } from 'react'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { institutionsApi } from '../api/institutionsApi'
import { ADDRESS_FIELDS, formatDate } from '../constants'
import { InstitutionForm } from './InstitutionForm'

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="mt-1 text-sm break-words text-slate-900">{children || <span className="text-slate-400">Not set</span>}</dd>
    </div>
  )
}

/** Shows an institution and lets permitted users edit it. `editMode`: 'super' | 'admin'. */
export function InstitutionDetailsCard({ institution, editMode, onUpdated, actions }) {
  const [isEditing, setIsEditing] = useState(false)
  const address = ADDRESS_FIELDS.map(({ key }) => institution.address[key.split('.')[1]]).filter(Boolean).join(', ')

  const handleSave = async (payload) => {
    const updated = await institutionsApi.update(institution.id, payload)
    setIsEditing(false)
    onUpdated(updated)
  }

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{institution.name}</h1>
            <StatusBadge isActive={institution.isActive} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {institution.code} · <span className="capitalize">{institution.institutionType}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions}
          <Button variant="secondary" onClick={() => setIsEditing(true)}>
            {editMode === 'admin' ? 'Edit contact details' : 'Edit'}
          </Button>
        </div>
      </div>

      <dl className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Contact email">{institution.email}</Detail>
        <Detail label="Phone">{institution.phone}</Detail>
        <Detail label="Website">
          {institution.website && (
            <a href={institution.website} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">
              {institution.website}
            </a>
          )}
        </Detail>
        <Detail label="Address">{address}</Detail>
        <Detail label="Added">{formatDate(institution.createdAt)}</Detail>
      </dl>

      {isEditing && (
        <Modal title={editMode === 'admin' ? 'Edit contact details' : 'Edit institution'} onClose={() => setIsEditing(false)} size="lg">
          <InstitutionForm
            mode={editMode}
            institution={institution}
            onSubmit={handleSave}
            onCancel={() => setIsEditing(false)}
            submitLabel="Save changes"
          />
        </Modal>
      )}
    </section>
  )
}
