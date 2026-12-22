import { useCallback } from 'react'
import { Alert } from '../components/ui/Alert'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { Spinner } from '../components/ui/Spinner'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { learningApi } from '../features/learning/api/learningApi'
import { ModuleCard } from '../features/learning/components/ModuleCard'
import { ModuleFilters } from '../features/learning/components/ModuleFilters'
import { useModuleFilters } from '../features/learning/useModuleFilters'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const PAGE_SIZE = 9

/** One catalog section (global or institution modules), with its own pagination. */
function ModuleSection({ title, description, scope, query, page, onPageChange, isFiltered, progressByModule }) {
  const load = useCallback(
    (signal) =>
      learningApi.list(
        { scope, status: 'published', page, limit: PAGE_SIZE, search: query.search, category: query.category, difficulty: query.difficulty, language: query.language },
        signal,
      ),
    [scope, page, query.search, query.category, query.difficulty, query.language],
  )
  const { data, error, isLoading } = useApiData(load)
  const modules = data?.modules ?? []

  return (
    <section aria-labelledby={`${scope}-heading`} className="space-y-4">
      <div>
        <h2 id={`${scope}-heading`} className="text-xl font-extrabold text-slate-900">
          {title}
        </h2>
        <p className="text-sm text-slate-600">{description}</p>
      </div>
      {error && <Alert variant="error">{error.message}</Alert>}
      {!data && isLoading ? (
        <div className="flex justify-center py-10 text-brand-600" role="status" aria-label={`Loading ${title}`}>
          <Spinner className="size-6" />
        </div>
      ) : modules.length === 0 && !error ? (
        <EmptyState
          title={isFiltered ? 'No modules match your search' : 'No modules here yet'}
          message={isFiltered ? 'Try another word, category or level.' : 'New modules will appear here once they are published.'}
        />
      ) : (
        <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${isLoading ? 'opacity-60' : ''}`}>
          {modules.map((module) => (
            <ModuleCard key={module.id} module={module} progress={progressByModule?.[module.id]} />
          ))}
        </div>
      )}
      <Pagination pagination={data?.pagination} onPageChange={onPageChange} itemLabel="modules" />
    </section>
  )
}

export function LearnPage() {
  useDocumentTitle('Learn')
  const { user } = useAuth()
  const isLearner = user.role === ROLES.STUDENT || user.role === ROLES.TEACHER
  const globalFilters = useModuleFilters()
  const { filters, setFilter, query, isFiltered } = globalFilters
  const institutionPage = useModuleFilters()

  const { data: progress } = useApiData(isLearner ? learningApi.myProgress : noProgress)
  const progressByModule = progress ? Object.fromEntries(progress.map((p) => [p.module, p.completionPercentage])) : undefined

  const changeFilter = (key, value) => {
    setFilter(key, value)
    institutionPage.setPage(1)
  }

  return (
    <div className="space-y-10">
      <div>
        <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">Learn. Prepare. Respond.</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Learning modules</h1>
        <p className="mt-2 max-w-2xl text-slate-600">Short, practical lessons on staying safe before, during and after disasters.</p>
      </div>

      <ModuleFilters filters={filters} onChange={changeFilter} />

      {(user.institution || user.role === ROLES.SUPER_ADMIN) && (
        <ModuleSection
          title={user.role === ROLES.SUPER_ADMIN ? 'Institution modules' : "My institution's modules"}
          description={
            user.role === ROLES.SUPER_ADMIN
              ? 'Published modules created for individual institutions.'
              : 'Created by your school or college, only for its members.'
          }
          scope="institution"
          query={query}
          page={institutionPage.page}
          onPageChange={institutionPage.setPage}
          isFiltered={isFiltered}
          progressByModule={progressByModule}
        />
      )}

      <ModuleSection
        title="Global modules"
        description="Available to every ResQLearn learner."
        scope="global"
        query={query}
        page={globalFilters.page}
        onPageChange={globalFilters.setPage}
        isFiltered={isFiltered}
        progressByModule={progressByModule}
      />
    </div>
  )
}

const noProgress = () => Promise.resolve(null)
