import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Badge } from '../components/ui/Badge'
import { EmptyState } from '../components/ui/EmptyState'
import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
import { ResponsiveTable } from '../components/ui/ResponsiveTable'
import { Skeleton } from '../components/ui/Skeleton'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { ProgressBar } from '../features/learning/components/ProgressBar'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { assignmentsApi } from '../services/assignmentsApi'

const STATUS = {
  done: { label: 'Done', tone: 'green' },
  overdue: { label: 'Overdue', tone: 'red' },
  due_soon: { label: 'Due soon', tone: 'amber' },
  assigned: { label: 'Assigned', tone: 'blue' },
}
const CONTENT = {
  module: { label: 'Module', icon: 'book', path: (id) => `/learn/${id}` },
  quiz: { label: 'Quiz', icon: 'quiz', path: (id) => `/quizzes/${id}` },
  simulation: { label: 'Simulation', icon: 'compass', path: (id) => `/simulations/${id}` },
}
const fmtDue = (value) => (value ? new Date(value).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : 'No due date')

export function AssignmentsPage() {
  useDocumentTitle('Assignments')
  const { user } = useAuth()
  const isStaff = user.role === ROLES.TEACHER || user.role === ROLES.INSTITUTION_ADMIN
  const [items, setItems] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    assignmentsApi
      .list({ page: 1, limit: 50 })
      .then((d) => active && setItems(d.items ?? []))
      .catch((err) => active && setError(err.message))
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments"
        icon="assignment"
        description={isStaff ? 'Work assigned to your classes and how many students have finished it.' : 'Work your teachers have assigned to your classes.'}
      />
      {error && <Alert variant="error">{error}</Alert>}
      {items === null && !error ? (
        <div className="space-y-3" role="status" aria-label="Loading assignments">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      ) : items?.length === 0 ? (
        <EmptyState title="No assignments found" message={isStaff ? 'Assignments you create for a class appear here.' : 'When a teacher assigns work, it will appear here.'} />
      ) : isStaff ? (
        <ResponsiveTable
          caption="Assignments"
          rows={items ?? []}
          rowKey={(a) => a._id}
          columns={[
            { key: 'class', label: 'Class', render: (a) => <span className="font-extrabold text-slate-900">{a.className || a.classId}</span> },
            {
              key: 'type',
              label: 'Type',
              render: (a) => {
                const content = CONTENT[a.contentType] ?? { label: a.contentType, icon: 'list' }
                return (
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Icon name={content.icon} className="size-4 text-slate-500" />
                    {content.label}
                  </span>
                )
              },
            },
            { key: 'due', label: 'Due', render: (a) => fmtDue(a.dueAt) },
            {
              key: 'completion',
              label: 'Completion',
              render: (a) => (
                <span className="inline-block w-40 text-left">
                  <span className="text-xs font-bold text-slate-600">
                    {a.completedCount}/{a.totalStudents} students ({a.completionRatePct}%)
                  </span>
                  <ProgressBar value={a.completionRatePct} size="sm" showLabel={false} label="Completion" />
                </span>
              ),
            },
          ]}
        />
      ) : (
        <ul className="space-y-3">
          {(items ?? []).map((a) => {
            const content = CONTENT[a.contentType] ?? { label: a.contentType, icon: 'list', path: () => '/learn' }
            const status = STATUS[a.status] ?? { label: a.status, tone: 'gray' }
            return (
              <li key={a._id}>
                <Link
                  to={content.path(a.contentId)}
                  className="group flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                >
                  <span
                    className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${a.isDone ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700'}`}
                  >
                    <Icon name={a.isDone ? 'checkCircle' : content.icon} className="size-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold text-slate-900 group-hover:text-brand-700">
                      {content.label}
                      {a.className ? <span className="font-semibold text-slate-500"> · {a.className}</span> : null}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600">
                      <Icon name="calendar" className="size-4 text-slate-400" />
                      {a.dueAt ? `Due ${fmtDue(a.dueAt)}` : 'No due date'}
                    </p>
                  </div>
                  <Badge tone={status.tone} dot>
                    {status.label}
                  </Badge>
                  <Icon name="chevronRight" className="hidden size-5 text-slate-400 group-hover:text-brand-600 sm:block" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
