import { Alert } from '../components/ui/Alert'
import { ButtonLink } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { StatCard } from '../components/ui/StatCard'
import { institutionsApi } from '../features/institutions/api/institutionsApi'
import { InstitutionList } from '../features/institutions/components/InstitutionList'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'


export function SuperAdminDashboard() {
  useDocumentTitle('Institutions')
  const { data: stats, error } = useApiData(institutionsApi.platformStats)

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Super admin"
        title="Institutions"
        icon="building"
        description="Every school and college on ResQLearn, with their status and totals."
        actions={
          <>
            <ButtonLink to="/reports/platform" variant="secondary" icon="chart">
              Platform reports
            </ButtonLink>
            <ButtonLink to="/institutions/new" icon="plus">
              New institution
            </ButtonLink>
          </>
        }
      />

      {error && <Alert variant="error">{error.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total institutions" value={stats?.institutions.total} icon="building" tone="brand" />
        <StatCard label="Active institutions" value={stats?.institutions.active} icon="checkCircle" tone="emerald" />
        <StatCard label="Inactive institutions" value={stats?.institutions.inactive} icon="lock" tone="amber" />
        <StatCard label="Total users" value={stats?.users.total} hint={stats && `${stats.users.active} active`} icon="users" tone="sky" />
      </div>

      <InstitutionList
        emptyAction={
          <ButtonLink to="/institutions/new" icon="plus">
            Create institution
          </ButtonLink>
        }
      />
    </div>
  )
}
