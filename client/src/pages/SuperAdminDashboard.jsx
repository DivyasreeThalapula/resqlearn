import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { StatCard } from '../components/ui/StatCard'
import { institutionsApi } from '../features/institutions/api/institutionsApi'
import { InstitutionList } from '../features/institutions/components/InstitutionList'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const NEW_INSTITUTION_LINK =
  'inline-flex items-center justify-center rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700'

export function SuperAdminDashboard() {
  useDocumentTitle('Institutions')
  const { data: stats, error } = useApiData(institutionsApi.platformStats)

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-alert-600 uppercase">Super admin</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Institutions</h1>
        </div>
        <Link to="/institutions/new" className={NEW_INSTITUTION_LINK}>
          New institution
        </Link>
      </div>

      {error && <Alert variant="error">{error.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total institutions" value={stats?.institutions.total} />
        <StatCard label="Active institutions" value={stats?.institutions.active} />
        <StatCard label="Inactive institutions" value={stats?.institutions.inactive} />
        <StatCard label="Total users" value={stats?.users.total} hint={stats && `${stats.users.active} active`} />
      </div>

      <InstitutionList
        emptyAction={
          <Link to="/institutions/new" className={NEW_INSTITUTION_LINK}>
            Create institution
          </Link>
        }
      />
    </div>
  )
}
