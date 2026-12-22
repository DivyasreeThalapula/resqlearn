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
          <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">Super Admin</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Platform Aggregate Reports</h1>
        </div>
        <a
          href={reportsApi.platformCsvUrl({ from, to })}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700"
        >
          Export CSV
        </a>
      </div>

      {error && <Alert variant="error">{error.message}</Alert>}

      <div className="grid gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:grid-cols-2">
        <TextField label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label="To date" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>

      {totals && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon="building" tone="brand" label="Institutions" value={totals.institutionsTotal} hint={`${totals.institutionsActive} active`} />
          <StatCard icon="graduation" tone="brand" label="Teachers" value={totals.teachersTotal} />
          <StatCard icon="users" tone="sky" label="Students" value={totals.studentsTotal} />
          <StatCard icon="layers" tone="amber" label="Classes & Modules" value={`${totals.classesTotal} / ${totals.modulesTotal}`} hint={`${totals.classesActive} active classes`} />
        </div>
      )}

      {activity && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard icon="book" tone="brand" label="Progress records" value={activity.progressRecords} />
          <StatCard icon="quiz" tone="amber" label="Submitted quiz attempts" value={activity.quizAttempts} />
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
