import { useCallback, useState } from 'react'
import { Alert } from '../components/ui/Alert'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { Pagination } from '../components/ui/Pagination'
import { Select } from '../components/ui/Select'
import { StatCard } from '../components/ui/StatCard'
import { TextField } from '../components/ui/TextField'
import { useAuth } from '../features/auth/useAuth'
import { reportsApi } from '../features/reports/api/reportsApi'
import { apiClient } from '../services/apiClient'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const fmtPct = (v) => (v === null || v === undefined ? '—' : `${v}%`)

export function InstitutionReportsPage() {
  useDocumentTitle('Institution Reports')
  const { user } = useAuth()
  const institutionId = user?.institution

  const [classId, setClassId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)

  const loadClassOptions = useCallback(
    async (signal) => {
      if (!institutionId) return []
      const res = await apiClient.get(`/institutions/${institutionId}/classes`, {
        params: { status: 'all', page: 1, limit: 200 },
        signal,
      })
      const list = res.data?.data ?? []
      return list.map((c) => ({
        value: String(c._id ?? c.id),
        label: `${c.name} (${c.academicYear})`,
      }))
    },
    [institutionId],
  )
  const { data: classOptionsData } = useApiData(loadClassOptions)
  const classOptions = classOptionsData ?? []

  const loadReport = useCallback(
    (signal) => reportsApi.institutionReport({ classId, from, to, page, limit: 20 }, signal),
    [classId, from, to, page],
  )
  const { data, error, isLoading } = useApiData(loadReport)

  if (isLoading && !data) return <FullPageLoader label="Loading institution report…" />

  const summary = data?.summary
  const classes = data?.classes ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-alert-600 uppercase">Institution Admin</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Institution Reports</h1>
        </div>
        <a
          href={reportsApi.institutionCsvUrl({ classId, from, to })}
          className="inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Export CSV
        </a>
      </div>

      {error && <Alert variant="error">{error.message}</Alert>}

      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <Select
          label="Class filter"
          value={classId}
          onChange={(e) => {
            setClassId(e.target.value)
            setPage(1)
          }}
          options={[{ value: '', label: 'All classes' }, ...classOptions]}
        />
        <TextField
          label="From date"
          type="date"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value)
            setPage(1)
          }}
        />
        <TextField
          label="To date"
          type="date"
          value={to}
          onChange={(e) => {
            setTo(e.target.value)
            setPage(1)
          }}
        />
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Unique students" value={summary.uniqueStudentsCount} hint={`${summary.classesCount} classes`} />
          <StatCard label="Module completion" value={fmtPct(summary.moduleCompletionRatePct)} />
          <StatCard label="Quiz average" value={fmtPct(summary.quizAvgPct)} hint={`Pass: ${fmtPct(summary.quizPassRatePct)}`} />
          <StatCard
            label="Simulations started"
            value={summary.simulationRunsStarted}
            hint={`${summary.simulationRunsCompleted} completed · ${summary.simulationRunsInProgress} active`}
          />
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
            <tr>
              <th className="px-4 py-3">Class</th>
              <th className="px-4 py-3">Students</th>
              <th className="px-4 py-3">Module completion</th>
              <th className="px-4 py-3">Quiz avg</th>
              <th className="px-4 py-3">Quiz pass</th>
              <th className="px-4 py-3">Simulations</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {classes.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-medium text-slate-900">
                  {c.name} <span className="text-slate-500">({c.academicYear})</span>
                </td>
                <td className="px-4 py-3">{c.studentCount}</td>
                <td className="px-4 py-3">{fmtPct(c.moduleCompletionRatePct)}</td>
                <td className="px-4 py-3">{fmtPct(c.quizAvgPct)}</td>
                <td className="px-4 py-3">{fmtPct(c.quizPassRatePct)}</td>
                <td className="px-4 py-3">
                  {c.simulationRunsCompleted}/{c.simulationRunsStarted} done ({c.simulationRunsInProgress} active)
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data?.pagination && (
          <Pagination
            page={data.pagination.page}
            limit={data.pagination.limit}
            total={data.pagination.total}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  )
}
