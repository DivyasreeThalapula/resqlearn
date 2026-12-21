import { useCallback, useState } from 'react'
import { Alert } from '../components/ui/Alert'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { StatCard } from '../components/ui/StatCard'
import { TextField } from '../components/ui/TextField'
import { reportsApi } from '../features/reports/api/reportsApi'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function SuperAdminReportsPage() {
  useDocumentTitle('Platform Reports')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const loadReport = useCallback((signal) => reportsApi.platformReport({ from, to }, signal), [from, to])
  const { data, error, isLoading } = useApiData(loadReport)

  if (isLoading && !data) return <FullPageLoader label="Loading platform report…" />

  const totals = data?.totals
  const activity = data?.activity

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-alert-600 uppercase">Super Admin</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Platform Aggregate Reports</h1>
        </div>
        <a
          href={reportsApi.platformCsvUrl({ from, to })}
          className="inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Export CSV
        </a>
      </div>

      {error && <Alert variant="error">{error.message}</Alert>}

      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <TextField label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label="To date" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>

      {totals && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Institutions" value={totals.institutionsTotal} hint={`${totals.institutionsActive} active`} />
          <StatCard label="Teachers" value={totals.teachersTotal} />
          <StatCard label="Students" value={totals.studentsTotal} />
          <StatCard label="Classes & Modules" value={`${totals.classesTotal} / ${totals.modulesTotal}`} hint={`${totals.classesActive} active classes`} />
        </div>
      )}

      {activity && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Progress records" value={activity.progressRecords} />
          <StatCard label="Submitted quiz attempts" value={activity.quizAttempts} />
          <StatCard
            label="Simulation runs started"
            value={activity.simulationRunsStarted}
            hint={`${activity.simulationRunsCompleted} completed · ${activity.simulationRunsInProgress} in progress`}
          />
        </div>
      )}
    </div>
  )
}
