import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Spinner } from '../components/ui/Spinner'
import { TextField } from '../components/ui/TextField'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { ScopeBadge } from '../features/learning/components/LearningBadges'
import { formatDateTime } from '../features/quizzes/constants'
import { reviewApi } from '../features/review/api/reviewApi'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const TYPE_LABEL = {
  module: 'Module',
  quiz: 'Quiz',
  simulation: 'Simulation',
}

const EDIT_PATH = {
  module: (id) => `/manage/modules/${id}`,
  quiz: (id) => `/manage/quizzes/${id}`,
  simulation: (id) => `/manage/simulations/${id}`,
}

/** Admin review queue: modules, quizzes, and simulations currently in_review. */
export function ReviewQueuePage() {
  useDocumentTitle('Review queue')
  const { user } = useAuth()
  const isSuper = user.role === ROLES.SUPER_ADMIN
  const load = useCallback((signal) => reviewApi.queue(signal), [])
  const { data: items, error, isLoading, reload } = useApiData(load)

  const [commentByKey, setCommentByKey] = useState({})
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyKey, setBusyKey] = useState(null)

  const keyOf = (item) => `${item.entityType}:${item.id}`

  const approve = async (item) => {
    const key = keyOf(item)
    setActionError('')
    setNotice('')
    setBusyKey(key)
    try {
      await reviewApi.approve(item.entityType, item.id, {
        expectedVersion: item.version,
        comment: (commentByKey[key] ?? '').trim(),
      })
      setNotice(`Approved and published "${item.title}".`)
      reload()
    } catch (err) {
      setActionError(err.message)
    } finally {
      setBusyKey(null)
    }
  }

  const requestChanges = async (item) => {
    const key = keyOf(item)
    const comment = (commentByKey[key] ?? '').trim()
    if (comment.length < 3) {
      setActionError('Enter a comment (at least 3 characters) before requesting changes.')
      return
    }
    setActionError('')
    setNotice('')
    setBusyKey(key)
    try {
      await reviewApi.requestChanges(item.entityType, item.id, {
        expectedVersion: item.version,
        comment,
      })
      setNotice(`Requested changes on "${item.title}".`)
      reload()
    } catch (err) {
      setActionError(err.message)
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">
          {isSuper ? 'Super admin' : 'Institution admin'}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Review queue</h1>
        <p className="mt-1 text-sm text-slate-600">
          Inspect submitted modules, quizzes, and simulations. A reviewer must be different from the author.
        </p>
      </div>

      {notice && <Alert variant="success">{notice}</Alert>}
      {actionError && <Alert variant="error">{actionError}</Alert>}
      {error && <Alert variant="error">{error.message}</Alert>}

      {!items && isLoading ? (
        <div className="flex justify-center py-12 text-brand-600" role="status" aria-label="Loading review queue">
          <Spinner className="size-6" />
        </div>
      ) : (items ?? []).length === 0 && !error ? (
        <EmptyState
          title="Nothing awaiting review"
          message="Content submitted for review will appear here for approval."
        />
      ) : (
        <ul className="space-y-4">
          {items.map((item) => {
            const key = keyOf(item)
            const isBusy = busyKey === key
            return (
              <li key={key} className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="blue">{TYPE_LABEL[item.entityType] ?? item.entityType}</Badge>
                      <ScopeBadge scope={item.scope} />
                      <Badge tone="gray">v{item.version}</Badge>
                    </div>
                    <h2 className="mt-2 text-lg font-extrabold text-slate-900">
                      <Link to={EDIT_PATH[item.entityType](item.id)} className="text-brand-700 hover:underline">
                        {item.title}
                      </Link>
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Submitted by {item.author?.name ?? 'Admin'} · {formatDateTime(item.submittedAt)}
                    </p>
                  </div>

                  <Link
                    to={EDIT_PATH[item.entityType](item.id)}
                    className="inline-flex items-center rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 ring-inset hover:bg-slate-50"
                  >
                    Inspect content
                  </Link>
                </div>

                {!item.canApprove && (
                  <Alert variant="info">
                    You submitted or last edited this version. Another administrator must approve it.
                  </Alert>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <TextField
                      label="Review comment"
                      placeholder="Optional for approval; required to request changes"
                      value={commentByKey[key] ?? ''}
                      onChange={(e) => setCommentByKey((prev) => ({ ...prev, [key]: e.target.value }))}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.canApprove && (
                      <Button type="button" onClick={() => approve(item)} isLoading={isBusy}>
                        Approve &amp; publish
                      </Button>
                    )}
                    <Button variant="secondary" type="button" onClick={() => requestChanges(item)} isLoading={isBusy}>
                      Request changes
                    </Button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
