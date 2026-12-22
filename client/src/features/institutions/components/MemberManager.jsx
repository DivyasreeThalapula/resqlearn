import { useCallback, useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { EmptyState } from '../../../components/ui/EmptyState'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { Spinner } from '../../../components/ui/Spinner'
import { TextField } from '../../../components/ui/TextField'
import { useApiData } from '../../../hooks/useApiData'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { institutionsApi } from '../api/institutionsApi'
import { privacyApi } from '../../privacy/api/privacyApi'
import { DeletePersonalDataDialog } from '../../privacy/components/DeletePersonalDataDialog'
import { StudentConsentDialog } from '../../privacy/components/StudentConsentDialog'
import { AGE_GROUP_OPTIONS } from '../../privacy/constants'
import { formatDate, MEMBER_KINDS, STATUS_FILTER_OPTIONS } from '../constants'
import { MemberForm } from './MemberForm'
import { TemporaryPasswordDialog } from './TemporaryPasswordDialog'

const PAGE_SIZE = 10

const CONSENT_LABELS = { given: 'Consent given', withdrawn: 'Consent withdrawn', not_recorded: 'No consent recorded' }

/** e.g. "Under 18 · Consent given". Adults need no guardian consent. */
const consentSummary = (privacy) => {
  const age = AGE_GROUP_OPTIONS.find((o) => o.value === privacy?.ageGroup)?.label ?? 'Age not known'
  if (privacy?.ageGroup === '18_or_over') return age
  return `${privacy?.ageGroup === 'unknown' ? 'Age not known' : age} · ${CONSENT_LABELS[privacy?.guardianConsent] ?? CONSENT_LABELS.not_recorded}`
}

/**
 * Lists one kind of person (admins, teachers or students) in an institution,
 * with search, status filter, pagination, add, edit and activate/deactivate.
 * `canAdd`: false for a deactivated institution. `onChanged` refreshes totals elsewhere.
 */
export function MemberManager({ institutionId, kind, canAdd = true, onChanged }) {
  const { title, singular } = MEMBER_KINDS[kind]
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  // { type: 'add' | 'edit' | 'deactivate' | 'reset' | 'temporaryPassword' | 'consent' | 'deleteData', member?, temporaryPassword? }
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const debouncedSearch = useDebouncedValue(search.trim())

  const load = useCallback(
    (signal) =>
      institutionsApi.listMembers(
        institutionId,
        kind,
        { page, limit: PAGE_SIZE, search: debouncedSearch, status },
        signal,
      ),
    [institutionId, kind, page, debouncedSearch, status],
  )
  const { data, error, isLoading, reload } = useApiData(load)
  const members = data?.users ?? []
  const isFiltered = Boolean(debouncedSearch) || status !== 'all'

  const afterChange = (message) => {
    setNotice(message)
    setActionError('')
    setDialog(null)
    reload()
    onChanged?.()
  }

  const create = async (payload) => {
    const member = await institutionsApi.createMember(institutionId, kind, payload)
    afterChange(`${member.name} was added as a ${singular}.`)
  }

  const save = async (payload) => {
    const member = await institutionsApi.updateMember(institutionId, kind, dialog.member.id, payload)
    afterChange(`${member.name} was updated.`)
  }

  const setActive = async (member, isActive) => {
    const updated = await institutionsApi.updateMember(institutionId, kind, member.id, { isActive })
    afterChange(`${updated.name} was ${isActive ? 'activated' : 'deactivated'}.`)
  }

  // After a reset the temporary password is shown once, in its own dialog.
  const resetPassword = async (member) => {
    const { user, temporaryPassword } = await institutionsApi.resetMemberPassword(institutionId, kind, member.id)
    setNotice(`${user.name}'s password was reset. They must choose a new one when they next log in.`)
    setActionError('')
    setDialog({ type: 'temporaryPassword', member: user, temporaryPassword })
  }

  const downloadData = (member) => {
    setActionError('')
    privacyApi.downloadMemberData(institutionId, kind, member.id).catch((err) => setActionError(err.message))
  }

  const deleteData = async (confirmEmail) => {
    await privacyApi.anonymiseMember(institutionId, kind, dialog.member.id, confirmEmail)
    afterChange(`${dialog.member.name}'s personal data was deleted.`)
  }

  const saveConsent = async (payload) => {
    const updated = await privacyApi.setStudentConsent(institutionId, dialog.member.id, payload)
    afterChange(`Consent details saved for ${updated.name}.`)
  }

  const activate = (member) => {
    setActionError('')
    setActive(member, true).catch((err) => setActionError(err.message))
  }

  return (
    <section aria-label={title} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <TextField
            label={`Search ${title.toLowerCase()}`}
            type="search"
            placeholder="Name or email"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
        </div>
        <Select
          label="Status"
          className="sm:w-44"
          options={STATUS_FILTER_OPTIONS}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(1)
          }}
        />
        {canAdd && <Button onClick={() => setDialog({ type: 'add' })}>Add {singular}</Button>}
      </div>

      {notice && <Alert variant="success">{notice}</Alert>}
      {actionError && <Alert variant="error">{actionError}</Alert>}
      {error && <Alert variant="error">{error.message}</Alert>}

      {!data && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label={`Loading ${title.toLowerCase()}`}>
          <Spinner className="size-6" />
        </div>
      ) : members.length === 0 && !error ? (
        <EmptyState
          title={isFiltered ? `No ${title.toLowerCase()} match your search` : `No ${title.toLowerCase()} yet`}
          message={isFiltered ? 'Try a different name, email or status.' : canAdd ? `Add the first ${singular} to get started.` : null}
        />
      ) : (
        <div className={`overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm ${isLoading ? 'opacity-60' : ''}`}>
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-extrabold tracking-wide text-slate-600 uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Name</th>
                <th scope="col" className="px-4 py-3">Email</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="hidden px-4 py-3 xl:table-cell">Added</th>
                <th scope="col" className="px-4 py-3 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((member) => (
                <tr key={member.id}>
                  <td className="px-4 py-3 font-extrabold whitespace-nowrap text-slate-900">{member.name}</td>
                  <td className="px-4 py-3 text-slate-600 [overflow-wrap:anywhere]">{member.email}</td>
                  <td className="px-4 py-3">
                    <StatusBadge isActive={member.isActive} />
                    {kind === 'students' && (
                      <p className="mt-1 text-xs whitespace-nowrap text-slate-500">{consentSummary(member.privacy)}</p>
                    )}
                  </td>
                  <td className="hidden px-4 py-3 whitespace-nowrap text-slate-600 xl:table-cell">{formatDate(member.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-0.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setDialog({ type: 'edit', member })}
                        className="rounded-lg px-2 py-1 font-bold text-brand-700 hover:bg-brand-50"
                        aria-label={`Edit ${member.name}`}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDialog({ type: 'reset', member })}
                        className="rounded-lg px-2 py-1 font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        aria-label={`Reset password for ${member.name}`}
                      >
                        Reset password
                      </button>
                      {kind === 'students' && (
                        <button
                          type="button"
                          onClick={() => setDialog({ type: 'consent', member })}
                          className="rounded-lg px-2 py-1 font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          aria-label={`Age and consent for ${member.name}`}
                        >
                          Consent
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => downloadData(member)}
                        className="rounded-lg px-2 py-1 font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        aria-label={`Download ${member.name}'s data`}
                      >
                        Export data
                      </button>
                      <button
                        type="button"
                        onClick={() => setDialog({ type: 'deleteData', member })}
                        className="rounded-lg px-2 py-1 font-bold text-red-600 hover:bg-red-50 hover:text-red-700"
                        aria-label={`Delete ${member.name}'s personal data`}
                      >
                        Delete data
                      </button>
                      {member.isActive ? (
                        <button
                          type="button"
                          onClick={() => setDialog({ type: 'deactivate', member })}
                          className="rounded-lg px-2 py-1 font-bold text-red-600 hover:bg-red-50 hover:text-red-700"
                          aria-label={`Deactivate ${member.name}`}
                        >
                          Deactivate
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => activate(member)}
                          className="rounded-lg px-2 py-1 font-bold text-emerald-700 hover:bg-emerald-50"
                          aria-label={`Activate ${member.name}`}
                        >
                          Activate
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination pagination={data?.pagination} onPageChange={setPage} itemLabel={title.toLowerCase()} />

      {dialog?.type === 'add' && (
        <Modal title={`Add ${singular}`} onClose={() => setDialog(null)}>
          <MemberForm onSubmit={create} onCancel={() => setDialog(null)} submitLabel={`Add ${singular}`} />
        </Modal>
      )}
      {dialog?.type === 'edit' && (
        <Modal title={`Edit ${dialog.member.name}`} onClose={() => setDialog(null)}>
          <MemberForm member={dialog.member} onSubmit={save} onCancel={() => setDialog(null)} submitLabel="Save changes" />
        </Modal>
      )}
      {dialog?.type === 'deactivate' && (
        <ConfirmDialog
          title={`Deactivate ${dialog.member.name}?`}
          message={`They will be signed out and won't be able to log in until reactivated. Their account and data are kept.`}
          confirmLabel="Deactivate"
          onConfirm={() => setActive(dialog.member, false)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.type === 'reset' && (
        <ConfirmDialog
          title={`Reset ${dialog.member.name}'s password?`}
          message="A temporary password will be created and shown to you once. They will be signed out everywhere and must choose a new password when they next log in."
          confirmLabel="Reset password"
          onConfirm={() => resetPassword(dialog.member)}
          // Keep the temporary-password dialog that the reset opened.
          onClose={() => setDialog((current) => (current?.type === 'reset' ? null : current))}
        />
      )}
      {dialog?.type === 'consent' && (
        <StudentConsentDialog member={dialog.member} onSave={saveConsent} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === 'deleteData' && (
        <DeletePersonalDataDialog member={dialog.member} onConfirm={deleteData} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === 'temporaryPassword' && (
        <TemporaryPasswordDialog
          name={dialog.member.name}
          email={dialog.member.email}
          temporaryPassword={dialog.temporaryPassword}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  )
}
