import { useCallback, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { institutionsApi } from '../features/institutions/api/institutionsApi'
import { InstitutionDetailsCard } from '../features/institutions/components/InstitutionDetailsCard'
import { InstitutionStats } from '../features/institutions/components/InstitutionStats'
import { InstitutionStatusButton } from '../features/institutions/components/InstitutionStatusButton'
import { MemberTabs } from '../features/institutions/components/MemberTabs'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** Super admin view of one institution: details, status, totals and all its people. */
export function InstitutionDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const [notice, setNotice] = useState(location.state?.notice ?? '')

  const loadInstitution = useCallback((signal) => institutionsApi.get(id, signal), [id])
  const loadStats = useCallback((signal) => institutionsApi.stats(id, signal), [id])
  const { data: loaded, error, isLoading } = useApiData(loadInstitution)
  const { data: stats, reload: reloadStats } = useApiData(loadStats)
  const [updated, setUpdated] = useState(null)
  const institution = updated?.id === id ? updated : loaded
  useDocumentTitle(institution?.name ?? 'Institution')

  const handleUpdated = (next, message) => {
    setUpdated(next)
    setNotice(message)
  }

  if (!institution && isLoading) return <FullPageLoader label="Loading institution…" />

  return (
    <div className="space-y-6">
      <Link to="/dashboard" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
        ← Institutions
      </Link>
      {error && <Alert variant="error">{error.message}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      {institution && (
        <>
          {!institution.isActive && (
            <Alert variant="info">
              This institution is deactivated. Its users can't use institution features, and no one can be added until it is
              reactivated.
            </Alert>
          )}
          <InstitutionDetailsCard
            institution={institution}
            editMode="super"
            onUpdated={(next) => handleUpdated(next, 'Institution details saved.')}
            actions={
              <InstitutionStatusButton
                institution={institution}
                onChanged={(next) =>
                  handleUpdated(next, next.isActive ? 'Institution activated.' : 'Institution deactivated.')
                }
              />
            }
          />
          <InstitutionStats stats={stats} showAdmins />
          <MemberTabs
            institutionId={institution.id}
            kinds={['admins', 'teachers', 'students']}
            canAdd={institution.isActive}
            onChanged={reloadStats}
          />
        </>
      )}
    </div>
  )
}
