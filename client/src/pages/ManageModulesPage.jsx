import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { Select } from '../components/ui/Select'
import { Spinner } from '../components/ui/Spinner'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { institutionsApi } from '../features/institutions/api/institutionsApi'
import { learningApi } from '../features/learning/api/learningApi'
import { CategoryBadge, ModuleStatusBadge } from '../features/learning/components/LearningBadges'
import { ModuleFilters } from '../features/learning/components/ModuleFilters'
import { useModuleFilters } from '../features/learning/useModuleFilters'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const PAGE_SIZE = 15
const newLink =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700'
const loadInstitutionNames = (signal) => institutionsApi.list({ limit: 100 }, signal)
const noInstitutions = () => Promise.resolve(null)

/** Admin list of modules. Super admins: everything; institution admins: their own plus published global modules (read-only). */
export function ManageModulesPage() {
  useDocumentTitle('Manage modules')
  const { user } = useAuth()
  const isSuper = user.role === ROLES.SUPER_ADMIN
  const { filters, setFilter, query, page, setPage, isFiltered } = useModuleFilters({ status: 'all', scope: '' })

  const load = useCallback(
    (signal) =>
      learningApi.list(
        { page, limit: PAGE_SIZE, search: query.search, category: query.category, difficulty: query.difficulty, status: query.status, scope: query.scope, language: query.language },
        signal,
      ),
    [page, query.search, query.category, query.difficulty, query.status, query.scope, query.language],
  )
  const { data, error, isLoading } = useApiData(load)
  const { data: institutionList } = useApiData(isSuper ? loadInstitutionNames : noInstitutions)
  const institutionName = Object.fromEntries((institutionList?.institutions ?? []).map((i) => [i.id, i.name]))
  const modules = data?.modules ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">{isSuper ? 'Super admin' : 'Institution admin'}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Learning modules</h1>
          <p className="mt-1 text-sm text-slate-600">
            {isSuper
              ? 'Global modules reach every institution. Institution modules reach one institution only.'
              : "Create modules for your institution. Global modules are managed by ResQLearn and can be viewed here."}
          </p>
        </div>
        <Link to="/manage/modules/new" className={newLink}>
          New module
        </Link>
      </div>

      <ModuleFilters filters={filters} onChange={setFilter}>
        <Select
          label="Status"
          className="w-full flex-[1_1_8rem] sm:w-auto"
          options={[
            { value: 'all', label: 'All' },
            { value: 'draft', label: 'Draft' },
            { value: 'in_review', label: 'In review' },
            { value: 'published', label: 'Published' },
          ]}
          value={filters.status}
          onChange={(e) => setFilter('status', e.target.value)}
        />
        <Select
          label="Audience"
          className="md:w-40"
          options={[{ value: '', label: 'All' }, { value: 'global', label: 'Global' }, { value: 'institution', label: isSuper ? 'Institutions' : 'My institution' }]}
          value={filters.scope}
          onChange={(e) => setFilter('scope', e.target.value)}
        />
      </ModuleFilters>

      {error && <Alert variant="error">{error.message}</Alert>}

      {!data && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label="Loading modules">
          <Spinner className="size-6" />
        </div>
      ) : modules.length === 0 && !error ? (
        <EmptyState
          title={isFiltered || filters.status !== 'all' || filters.scope ? 'No modules match your filters' : 'No modules yet'}
          message="Create a module, add lessons, then publish it for learners."
          action={<Link to="/manage/modules/new" className={newLink}>Create module</Link>}
        />
      ) : (
        <div className={`overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm ${isLoading ? 'opacity-60' : ''}`}>
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-extrabold tracking-wide text-slate-600 uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Module</th>
                <th scope="col" className="hidden px-4 py-3 md:table-cell">Category</th>
                <th scope="col" className="px-4 py-3">Audience</th>
                <th scope="col" className="hidden px-4 py-3 sm:table-cell">Lessons</th>
                <th scope="col" className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {modules.map((module) => (
                <tr key={module.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link
                      to={module.canManage ? `/manage/modules/${module.id}` : `/learn/${module.id}`}
                      className="font-semibold text-brand-700 hover:underline"
                    >
                      {module.title}
                    </Link>
                    {!module.canManage && <span className="ml-2 text-xs text-slate-500">(view only)</span>}
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    <CategoryBadge category={module.category} />
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {module.scope === 'global' ? 'Global' : isSuper ? (institutionName[module.institution] ?? 'Institution') : 'My institution'}
                  </td>
                  <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">{module.lessonCount}</td>
                  <td className="px-4 py-3">
                    <ModuleStatusBadge status={module.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination pagination={data?.pagination} onPageChange={setPage} itemLabel="modules" />
    </div>
  )
}
