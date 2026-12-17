import { useCallback, useState } from 'react'
import { Alert } from '../components/ui/Alert'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { useAuth } from '../features/auth/useAuth'
import { institutionsApi } from '../features/institutions/api/institutionsApi'
import { InstitutionDetailsCard } from '../features/institutions/components/InstitutionDetailsCard'
import { InstitutionStats } from '../features/institutions/components/InstitutionStats'
import { MemberTabs } from '../features/institutions/components/MemberTabs'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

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

  return (
    <div className="space-y-6">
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
