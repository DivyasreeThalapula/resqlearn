import { useCallback } from 'react'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { preparednessApi } from '../features/preparedness/api/preparednessApi'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function EmergencyInfoPage() {
  useDocumentTitle('Emergency Information')
  const { user } = useAuth()
  const isAdmin = user.role === ROLES.SUPER_ADMIN || user.role === ROLES.INSTITUTION_ADMIN
  const load = useCallback((signal) => preparednessApi.getEmergencyInfo(signal), [])
  const { data, error, isLoading } = useApiData(load)

  if (isLoading && !data) return <FullPageLoader label="Loading emergency information…" />
  if (error) return <Alert variant="error">{error.message}</Alert>

  return (
    <div className="mx-auto max-w-4xl space-y-6 print:max-w-none print:space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">Preparedness</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Emergency Information</h1>
          <p className="mt-1 text-sm text-slate-600">
            Last reviewed:{' '}
            {data?.lastReviewedAt ? new Date(data.lastReviewedAt).toLocaleDateString() : 'Not reviewed yet'}
          </p>
        </div>
        <div className="print:hidden">
          <Button variant="secondary" onClick={() => window.print()}>
            Print sheet
          </Button>
        </div>
      </div>

      {isAdmin && data?.reviewOverdue && (
        <Alert variant="error">
          This emergency information sheet has not been reviewed in over a year. Please review and update it.
        </Alert>
      )}

      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm print:break-inside-avoid">
        <h2 className="text-lg font-extrabold text-slate-900">Emergency Contacts</h2>
        {data?.contacts?.length ? (
          <ul className="mt-3 divide-y divide-slate-100">
            {data.contacts.map((c) => (
              <li key={c._id ?? c.phone} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{c.name}</p>
                  <p className="text-slate-600">{c.role}</p>
                </div>
                <p className="font-mono font-semibold text-slate-900">{c.phone}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-600">No emergency contacts added yet.</p>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm print:break-inside-avoid">
        <h2 className="text-lg font-extrabold text-slate-900">Assembly Points</h2>
        {data?.assemblyPoints?.length ? (
          <ul className="mt-3 space-y-2 text-sm">
            {data.assemblyPoints.map((p) => (
              <li key={p._id ?? p.name} className="rounded-lg bg-slate-50 p-3">
                <p className="font-semibold text-slate-900">{p.name}</p>
                <p className="text-slate-700">{p.location}</p>
                {p.forClasses && <p className="text-xs text-slate-500">Classes: {p.forClasses}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-600">No assembly points added yet.</p>
        )}
      </section>

      {data?.evacuationMapUrl && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm print:break-inside-avoid">
          <h2 className="text-lg font-extrabold text-slate-900">Evacuation Map</h2>
          <img
            src={data.evacuationMapUrl}
            alt={data.evacuationMapAlt || 'Evacuation map'}
            className="mt-3 max-h-[60vh] w-full rounded-lg border border-slate-200 object-contain"
          />
        </section>
      )}
    </div>
  )
}
