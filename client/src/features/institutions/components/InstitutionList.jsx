import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../../../components/ui/Alert'
import { StatusBadge } from '../../../components/ui/Badge'
import { EmptyState } from '../../../components/ui/EmptyState'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { Spinner } from '../../../components/ui/Spinner'
import { TextField } from '../../../components/ui/TextField'
import { useApiData } from '../../../hooks/useApiData'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { institutionsApi } from '../api/institutionsApi'
import { INSTITUTION_TYPE_OPTIONS, STATUS_FILTER_OPTIONS } from '../constants'

const PAGE_SIZE = 10
const TYPE_FILTER_OPTIONS = [{ value: '', label: 'All types' }, ...INSTITUTION_TYPE_OPTIONS]

export function InstitutionList({ emptyAction }) {
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebouncedValue(search.trim())

  const load = useCallback(
    (signal) => institutionsApi.list({ page, limit: PAGE_SIZE, search: debouncedSearch, type, status }, signal),
    [page, debouncedSearch, type, status],
  )
  const { data, error, isLoading } = useApiData(load)
  const institutions = data?.institutions ?? []
  const isFiltered = Boolean(debouncedSearch || type) || status !== 'all'

  const resetPage = (setter) => (event) => {
    setter(event.target.value)
    setPage(1)
  }

  return (
    <section className="space-y-4" aria-label="Institutions">
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="flex-1">
          <TextField label="Search institutions" type="search" placeholder="Name or code" value={search} onChange={resetPage(setSearch)} />
        </div>
        <Select label="Type" className="md:w-40" options={TYPE_FILTER_OPTIONS} value={type} onChange={resetPage(setType)} />
        <Select label="Status" className="md:w-44" options={STATUS_FILTER_OPTIONS} value={status} onChange={resetPage(setStatus)} />
      </div>

      {error && <Alert variant="error">{error.message}</Alert>}

      {!data && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label="Loading institutions">
          <Spinner className="size-6" />
        </div>
      ) : institutions.length === 0 && !error ? (
        <EmptyState
          title={isFiltered ? 'No institutions match your filters' : 'No institutions yet'}
          message={isFiltered ? 'Try a different search, type or status.' : 'Create the first school or college to get started.'}
          action={isFiltered ? null : emptyAction}
        />
      ) : (
        <div className={`overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm ${isLoading ? 'opacity-60' : ''}`}>
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-extrabold tracking-wide text-slate-600 uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Institution</th>
                <th scope="col" className="px-4 py-3">Code</th>
                <th scope="col" className="hidden px-4 py-3 sm:table-cell">Type</th>
                <th scope="col" className="hidden px-4 py-3 md:table-cell">City</th>
                <th scope="col" className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {institutions.map((institution) => (
                <tr key={institution.id} className="transition-colors hover:bg-brand-50/40">
                  <td className="px-4 py-3">
                    <Link to={`/institutions/${institution.id}`} className="font-semibold text-brand-700 hover:underline">
                      {institution.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs whitespace-nowrap text-slate-600">{institution.code}</td>
                  <td className="hidden px-4 py-3 text-slate-600 capitalize sm:table-cell">{institution.institutionType}</td>
                  <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{institution.address.city ?? '–'}</td>
                  <td className="px-4 py-3">
                    <StatusBadge isActive={institution.isActive} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination pagination={data?.pagination} onPageChange={setPage} itemLabel="institutions" />
    </section>
  )
}
