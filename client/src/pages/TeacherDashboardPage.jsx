
import { useCallback, useMemo, useState } from 'react'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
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
  useDocumentTitle('Teacher Dashboard')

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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-alert-600 uppercase">
            Teacher
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Class Progress & Reports
          </h1>
        </div>

        {effectiveSelectedClassId && (
          <a
            href={reportsApi.teacherClassCsvUrl(effectiveSelectedClassId, {
              from,
              to,
            })}
            className="inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Export CSV
          </a>
        )}
      </div>

      {(overviewError || reportError || studentError) && (
        <Alert variant="error">
          {(overviewError || reportError || studentError)?.message}
        </Alert>
      )}

      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <Select
          label="Assigned class"
          value={effectiveSelectedClassId}
          onChange={(e) => {
            setSelectedClassId(e.target.value)
            setSelectedStudentId(null)
            setPage(1)
          }}
          options={classes.map((c) => ({
            value: c.id,
            label: `${c.name} (${c.academicYear})`,
          }))}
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
          <StatCard
            label="Students"
            value={activeOverview.studentCount}
          />
          <StatCard
            label="Module completion"
            value={fmtPct(activeOverview.moduleCompletionRatePct)}
          />
          <StatCard
            label="Quiz average"
            value={fmtPct(activeOverview.quizAvgPct)}
          />
          <StatCard
            label="Simulations started"
            value={activeOverview.simulationRunsStarted}
            hint={`${activeOverview.simulationRunsCompleted} completed · ${activeOverview.simulationRunsInProgress} in progress`}
          />
        </div>
      )}

      {!effectiveSelectedClassId ? (
        <EmptyState
          title="No classes assigned"
          description="Contact your institution administrator to be assigned to a class."
        />
      ) : loadingReport && !report ? (
        <FullPageLoader label="Loading student metrics…" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Modules</th>
                <th className="px-4 py-3">Quiz avg</th>
                <th className="px-4 py-3">Quiz pass</th>
                <th className="px-4 py-3">Simulations</th>
                <th className="px-4 py-3">Last active</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {(report?.students ?? []).map((s) => (
                <tr key={s.studentId}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {s.name}
                  </td>
                  <td className="px-4 py-3">
                    {s.modulesCompleted}/{s.modulesStarted} (
                    {fmtPct(s.moduleCompletionRatePct)})
                  </td>
                  <td className="px-4 py-3">{fmtPct(s.quizAvgPct)}</td>
                  <td className="px-4 py-3">{fmtPct(s.quizPassRatePct)}</td>
                  <td className="px-4 py-3">
                    {s.simulationRunsCompleted}/{s.simulationRunsStarted} done
                    ({s.simulationRunsInProgress} active)
                  </td>
                  <td className="px-4 py-3">
                    {fmtDate(s.lastActiveAt)}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      variant="secondary"
                      onClick={() => setSelectedStudentId(s.studentId)}
                    >
                      Inspect
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {report?.pagination && (
            <Pagination
              page={report.pagination.page}
              limit={report.pagination.limit}
              total={report.pagination.total}
              onPageChange={setPage}
            />
          )}
        </div>
      )}

      {studentDetail && (
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              {studentDetail.student.name} — Detailed Progress
            </h2>
            <Button
              variant="secondary"
              onClick={() => setSelectedStudentId(null)}
            >
              Close
            </Button>
          </div>

          <p className="text-sm text-slate-600">
            Modules: {studentDetail.modulesProgress.length} · Quiz attempts:{' '}
            {studentDetail.quizAttempts.length} · Simulation runs:{' '}
            {studentDetail.simulationRuns.length}
          </p>
        </section>
      )}
    </div>
  )
}
