import { useCallback, useState } from 'react'
import { Alert } from '../components/ui/Alert'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { Pagination } from '../components/ui/Pagination'
import { ResponsiveTable } from '../components/ui/ResponsiveTable'
import { Select } from '../components/ui/Select'
import { StatCard } from '../components/ui/StatCard'
import { TextField } from '../components/ui/TextField'
import { useAuth } from '../features/auth/useAuth'
import { reportsApi } from '../features/reports/api/reportsApi'
import { apiClient } from '../services/apiClient'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const fmtPct = (v) => (v === null || v === undefined ? '—' : `${v}%`)

const CLASS_COLUMNS = [
  {
    key: 'class',
    label: 'Class',
    render: (c) => (
      <span className="font-medium text-slate-900">
        {c.name} <span className="text-slate-500">({c.academicYear})</span>
      </span>
    ),
  },
  { key: 'students', label: 'Students', render: (c) => c.studentCount },
  { key: 'completion', label: 'Module completion', render: (c) => fmtPct(c.moduleCompletionRatePct) },
  { key: 'quizAvg', label: 'Quiz avg', render: (c) => fmtPct(c.quizAvgPct) },
  { key: 'quizPass', label: 'Quiz pass', render: (c) => fmtPct(c.quizPassRatePct) },
  {
    key: 'simulations',
    label: 'Simulations',
    render: (c) => `${c.simulationRunsCompleted}/${c.simulationRunsStarted} done (${c.simulationRunsInProgress} active)`,
  },
]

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
          <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">Institution Admin</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Institution Reports</h1>
        </div>
        <a
          href={reportsApi.institutionCsvUrl({ classId, from, to })}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700"
        >
          Export CSV
        </a>
      </div>

      {error && <Alert variant="error">{error.message}</Alert>}

      <div className="grid gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:grid-cols-3">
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
          <StatCard icon="users" tone="sky" label="Unique students" value={summary.uniqueStudentsCount} hint={`${summary.classesCount} classes`} />
          <StatCard icon="book" tone="brand" label="Module completion" value={fmtPct(summary.moduleCompletionRatePct)} />
          <StatCard icon="quiz" tone="amber" label="Quiz average" value={fmtPct(summary.quizAvgPct)} hint={`Pass: ${fmtPct(summary.quizPassRatePct)}`} />
          <StatCard
            label="Simulations started"
            value={summary.simulationRunsStarted}
            hint={`${summary.simulationRunsCompleted} completed · ${summary.simulationRunsInProgress} active`}
          />
        </div>
      )}

      <div className="space-y-2">
        <ResponsiveTable columns={CLASS_COLUMNS} rows={classes} rowKey={(c) => c.id} emptyMessage="No classes found." />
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
