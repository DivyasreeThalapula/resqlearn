import { useCallback, useState } from 'react'
import { Alert } from '../components/ui/Alert'
import { ButtonLink } from '../components/ui/Button'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { useAuth } from '../features/auth/useAuth'
import { institutionsApi } from '../features/institutions/api/institutionsApi'
import { InstitutionDetailsCard } from '../features/institutions/components/InstitutionDetailsCard'
import { InstitutionStats } from '../features/institutions/components/InstitutionStats'
import { MemberTabs } from '../features/institutions/components/MemberTabs'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const QUICK_LINKS = [
  { to: '/manage/reports', label: 'Reports', icon: 'chart' },
  { to: '/assignments', label: 'Assignments', icon: 'assignment' },
  { to: '/manage/modules', label: 'Modules', icon: 'layers' },
  { to: '/manage/review', label: 'Review queue', icon: 'shieldCheck' },
]

/** An institution admin's home: their own institution, its totals, teachers and students. */
export function InstitutionAdminDashboard() {
  useDocumentTitle('My institution')
  // The ID comes from the logged-in account; the API checks it again on every request.
  const { user } = useAuth()
  const institutionId = user.institution

  const loadInstitution = useCallback((signal) => institutionsApi.get(institutionId, signal), [institutionId])
  const loadStats = useCallback((signal) => institutionsApi.stats(institutionId, signal), [institutionId])
  const { data: loaded, error, isLoading } = useApiData(loadInstitution)
  const { data: stats, reload: reloadStats } = useApiData(loadStats)
  const [updated, setUpdated] = useState(null)
  const [notice, setNotice] = useState('')
  const institution = updated ?? loaded

  if (!institution && isLoading) return <FullPageLoader label="Loading your institution…" />
  if (!institution) {
    return <Alert variant="error">{error?.message ?? 'Your institution could not be loaded.'}</Alert>
  }

  const firstName = user.name.split(' ')[0]
  return (
    <div className="space-y-6">
      <section className="animate-rise-in flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-brand-50 px-5 py-5 ring-1 ring-brand-100 sm:px-7">
        <div>
          <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">Institution admin</p>
          <p className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">Welcome back, {firstName}</p>
          <p className="text-sm text-slate-600">Manage your people, content and reports from here.</p>
        </div>
        <nav aria-label="Quick links" className="flex flex-wrap gap-2">
          {QUICK_LINKS.map((link) => (
            <ButtonLink key={link.to} to={link.to} variant="secondary" size="sm" icon={link.icon}>
              {link.label}
            </ButtonLink>
          ))}
        </nav>
      </section>
      {notice && <Alert variant="success">{notice}</Alert>}
      <InstitutionDetailsCard
        institution={institution}
        editMode="admin"
        onUpdated={(next) => {
          setUpdated(next)
          setNotice('Contact details saved.')
        }}
      />
      <InstitutionStats stats={stats} />
      <MemberTabs institutionId={institution.id} kinds={['teachers', 'students']} onChanged={reloadStats} />
    </div>
  )
}
