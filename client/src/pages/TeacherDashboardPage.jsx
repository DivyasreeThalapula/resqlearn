
import { useCallback, useMemo, useState } from 'react'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { buttonClasses } from '../components/ui/buttonStyles'
import { CardHeader } from '../components/ui/Card'
import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
import { ResponsiveTable } from '../components/ui/ResponsiveTable'
import { ProgressBar } from '../features/learning/components/ProgressBar'
import { EmptyState } from '../components/ui/EmptyState'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { Pagination } from '../components/ui/Pagination'
import { Select } from '../components/ui/Select'
import { StatCard } from '../components/ui/StatCard'
import { TextField } from '../components/ui/TextField'
import { reportsApi } from '../features/reports/api/reportsApi'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const fmtPct = (v) => (v === null || v === undefined ? '—' : `${v}%`)
const fmtDate = (v) => (v ? new Date(v).toLocaleDateString() : '—')

export function TeacherDashboardPage() {
  useDocumentTitle('Teacher dashboard')

  const [selectedClassId, setSelectedClassId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [selectedStudentId, setSelectedStudentId] = useState(null)

  const loadClasses = useCallback(
    (signal) => reportsApi.teacherClasses({ page: 1, limit: 100 }, signal),
    [],
  )

  const {
    data: overview,
    error: overviewError,
    isLoading: loadingClasses,
  } = useApiData(loadClasses)

  const classes = useMemo(() => overview?.classes ?? [], [overview?.classes])

  // Derive the default class without updating state inside an effect.
  const effectiveSelectedClassId = classes.some(
    (c) => c.id === selectedClassId,
  )
    ? selectedClassId
    : classes[0]?.id ?? ''

  const loadClassReport = useCallback(
    (signal) =>
      effectiveSelectedClassId
        ? reportsApi.teacherClassReport(
            effectiveSelectedClassId,
            { page, limit: 20, from, to },
            signal,
          )
        : Promise.resolve(null),
    [effectiveSelectedClassId, page, from, to],
  )

  const {
    data: report,
    error: reportError,
    isLoading: loadingReport,
  } = useApiData(loadClassReport)

  const loadStudentDetail = useCallback(
    (signal) =>
      effectiveSelectedClassId && selectedStudentId
        ? reportsApi.teacherStudentDetail(
            effectiveSelectedClassId,
            selectedStudentId,
            { from, to },
            signal,
          )
        : Promise.resolve(null),
    [effectiveSelectedClassId, selectedStudentId, from, to],
  )

  const {
    data: studentDetail,
    error: studentError,
  } = useApiData(loadStudentDetail)

  if (loadingClasses && !overview) {
    return <FullPageLoader label="Loading your classes…" />
  }

  const activeOverview = classes.find(
    (c) => c.id === effectiveSelectedClassId,
  )

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teacher"
        title="Class progress & reports"
        icon="chart"
        description="See how your students are getting on, and spot who might need a hand."
        actions={
          effectiveSelectedClassId && (
            <a
              href={reportsApi.teacherClassCsvUrl(effectiveSelectedClassId, { from, to })}
              className={buttonClasses({ variant: 'secondary' })}
            >
              <Icon name="download" className="size-4.5" />
              Export CSV
            </a>
          )
        }
      />

      {(overviewError || reportError || studentError) && (
        <Alert variant="error">{(overviewError || reportError || studentError)?.message}</Alert>
      )}

      <div className="grid gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:grid-cols-3">
        <Select
          label="Assigned class"
          value={effectiveSelectedClassId}
          onChange={(e) => {
            setSelectedClassId(e.target.value)
            setSelectedStudentId(null)
            setPage(1)
          }}
          options={classes.map((c) => ({ value: c.id, label: `${c.name} (${c.academicYear})` }))}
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

      {activeOverview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Students" value={activeOverview.studentCount} icon="users" tone="sky" />
          <StatCard label="Module completion" value={fmtPct(activeOverview.moduleCompletionRatePct)} icon="book" tone="brand" />
          <StatCard label="Quiz average" value={fmtPct(activeOverview.quizAvgPct)} icon="quiz" tone="amber" />
          <StatCard
            label="Simulations started"
            value={activeOverview.simulationRunsStarted}
            icon="compass"
            tone="emerald"
            hint={`${activeOverview.simulationRunsCompleted} completed · ${activeOverview.simulationRunsInProgress} in progress`}
          />
        </div>
      )}

      {!effectiveSelectedClassId ? (
        <EmptyState
          title="No classes assigned"
          message="Contact your institution administrator to be assigned to a class."
        />
      ) : loadingReport && !report ? (
        <FullPageLoader label="Loading student metrics…" />
      ) : (
        <section aria-labelledby="students-heading" className="space-y-3">
          <h2 id="students-heading" className="text-lg font-extrabold text-slate-900">
            Students
          </h2>
          <ResponsiveTable
            caption="Student progress"
            rowKey={(s) => s.studentId}
            emptyMessage="No students in this class yet."
            rows={report?.students ?? []}
            columns={[
              {
                key: 'name',
                label: 'Student',
                render: (s) => (
                  <span className="flex items-center gap-2.5 font-extrabold text-slate-900">
                    <span className="hidden size-8 items-center justify-center rounded-full bg-slate-100 text-xs font-black text-slate-600 md:inline-flex">
                      {s.name
                        .split(' ')
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                    {s.name}
                  </span>
                ),
              },
              {
                key: 'modules',
                label: 'Modules',
                render: (s) => (
                  <span className="inline-block w-36 text-left">
                    <span className="text-xs font-bold text-slate-600">
                      {s.modulesCompleted}/{s.modulesStarted} completed
                    </span>
                    <ProgressBar value={s.moduleCompletionRatePct ?? 0} size="sm" showLabel={false} label={`${s.name} module completion`} />
                  </span>
                ),
              },
              { key: 'quizAvg', label: 'Quiz avg', render: (s) => <ScoreChip value={s.quizAvgPct} /> },
              { key: 'quizPass', label: 'Quiz pass', render: (s) => <span className="font-bold tabular-nums">{fmtPct(s.quizPassRatePct)}</span> },
              {
                key: 'sims',
                label: 'Simulations',
                render: (s) => (
                  <span className="text-slate-700">
                    {s.simulationRunsCompleted}/{s.simulationRunsStarted} done
                    {s.simulationRunsInProgress ? ` (${s.simulationRunsInProgress} active)` : ''}
                  </span>
                ),
              },
              { key: 'last', label: 'Last active', render: (s) => <span className="text-slate-600">{fmtDate(s.lastActiveAt)}</span> },
              {
                key: 'details',
                label: 'Details',
                render: (s) => (
                  <Button
                    variant={selectedStudentId === s.studentId ? 'soft' : 'secondary'}
                    size="sm"
                    icon="eye"
                    onClick={() => setSelectedStudentId(s.studentId)}
                  >
                    Inspect
                  </Button>
                ),
              },
            ]}
          />
          {report?.pagination && <Pagination pagination={report.pagination} onPageChange={setPage} itemLabel="students" />}
        </section>
      )}

      {studentDetail && (
        <section className="animate-rise-in space-y-4 rounded-3xl border border-brand-200 bg-white p-5 shadow-md sm:p-6" aria-labelledby="student-detail-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardHeader id="student-detail-heading" icon="user" title={`${studentDetail.student.name}: detailed progress`} />
            <Button variant="ghost" size="sm" icon="x" onClick={() => setSelectedStudentId(null)}>
              Close
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Modules" value={studentDetail.modulesProgress.length} icon="book" tone="brand" />
            <StatCard label="Quiz attempts" value={studentDetail.quizAttempts.length} icon="quiz" tone="amber" />
            <StatCard label="Simulation runs" value={studentDetail.simulationRuns.length} icon="compass" tone="sky" />
          </div>
        </section>
      )}
    </div>
  )
}

/** A quiz average with a colour hint: green at 75%+, amber below 50%. */
function ScoreChip({ value }) {
  if (value === null || value === undefined) return <span className="text-slate-400">—</span>
  const tone = value >= 75 ? 'bg-emerald-50 text-emerald-700' : value >= 50 ? 'bg-slate-100 text-slate-700' : 'bg-alert-50 text-alert-800'
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-sm font-extrabold tabular-nums ${tone}`}>{value}%</span>
}
