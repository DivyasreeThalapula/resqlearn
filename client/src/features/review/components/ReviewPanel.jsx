import { useCallback, useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { TextArea } from '../../../components/ui/TextArea'
import { useApiData } from '../../../hooks/useApiData'
import { ModuleStatusBadge } from '../../learning/components/LearningBadges'
import { formatDateTime } from '../../quizzes/constants'
import { reviewApi } from '../api/reviewApi'
import { VersionHistory } from './VersionHistory'

const ACTION_BADGE = {
  submitted: { tone: 'blue', label: 'Submitted' },
  approved: { tone: 'green', label: 'Approved' },
  changes_requested: { tone: 'gray', label: 'Changes requested' },
  unpublished: { tone: 'gray', label: 'Returned to draft' },
  comment: { tone: 'gray', label: 'Comment' },
  edited: { tone: 'gray', label: 'Edited' },
}

/**
 * Reusable review governance panel for ModuleEditorPage, QuizEditorPage,
 * and SimulationEditorPage.
 */
export function ReviewPanel({
  entityType,
  entity,
  notReadyReason = '',
  onUpdated,
  onProblems,
}) {
  const entityId = entity.id
  const version = entity.version ?? 1
  const loadHistory = useCallback(
    (signal) => reviewApi.history(entityType, entityId, signal),
    [entityType, entityId],
  )
  const { data: history, reload } = useApiData(loadHistory)

  const [actionComment, setActionComment] = useState('')
  const [newComment, setNewComment] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const status = entity.status
  const canApprove = Boolean(entity.canApprove)

  const runAction = async (fn, successMsg) => {
    setError('')
    setNotice('')
    onProblems?.([])
    setBusy(true)
    try {
      const res = await fn()
      const updated = res[entityType]
      if (updated) onUpdated?.(updated)
      setActionComment('')
      setNotice(successMsg)
      reload()
    } catch (err) {
      setError(err.message)
      if (Array.isArray(err.details)) onProblems?.(err.details)
    } finally {
      setBusy(false)
    }
  }

  const handleSubmitForReview = () =>
    runAction(() => reviewApi.submit(entityType, entityId, actionComment.trim()), 'Submitted for review.')

  const handleApprove = () =>
    runAction(
      () => reviewApi.approve(entityType, entityId, { expectedVersion: version, comment: actionComment.trim() }),
      'Approved and published.',
    )

  const handleRequestChanges = () => {
    if (actionComment.trim().length < 3) {
      setError('Enter a review comment (at least 3 characters) explaining what needs to change.')
      return
    }
    runAction(
      () => reviewApi.requestChanges(entityType, entityId, { expectedVersion: version, comment: actionComment.trim() }),
      'Changes requested. Content returned to draft.',
    )
  }

  const handleAddComment = async (e) => {
    e.preventDefault()
    if (newComment.trim().length < 3) {
      setError('Comment must be at least 3 characters.')
      return
    }
    setError('')
    setBusy(true)
    try {
      await reviewApi.addComment(entityType, entityId, newComment.trim())
      setNewComment('')
      reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="review-panel-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="review-panel-heading" className="text-lg font-extrabold text-slate-900">
              Review &amp; publishing
            </h2>
            <ModuleStatusBadge status={status} />
            <Badge tone="gray">v{version}</Badge>
          </div>
          {history?.submittedByUser && (
            <p className="mt-1 text-xs text-slate-500">
              Submitted by {history.submittedByUser.name} ({formatDateTime(history.review?.submittedAt)})
              {history.reviewedByUser && ` · Reviewed by ${history.reviewedByUser.name}`}
            </p>
          )}
        </div>
      </div>

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {status === 'draft' && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          {notReadyReason && <p className="text-sm text-slate-600">{notReadyReason}</p>}
          <TextArea
            label="Submission note (optional)"
            rows={2}
            value={actionComment}
            onChange={(e) => setActionComment(e.target.value)}
            placeholder="Summarize what changed or what the reviewer should check…"
          />
          <Button type="button" onClick={handleSubmitForReview} isLoading={busy} disabled={Boolean(notReadyReason)}>
            Submit for review
          </Button>
        </div>
      )}

      {status === 'in_review' && (
        <div className="space-y-3 rounded-xl border border-brand-200 bg-brand-50/50 p-4">
          {!canApprove && (
            <Alert variant="info">
              You submitted or last edited this version. A different administrator must approve and publish it.
            </Alert>
          )}
          <TextArea
            label="Reviewer comment (required to request changes)"
            rows={2}
            value={actionComment}
            onChange={(e) => setActionComment(e.target.value)}
            placeholder="Provide feedback or approval notes…"
          />
          <div className="flex flex-wrap gap-2">
            {canApprove && (
              <Button type="button" onClick={handleApprove} isLoading={busy}>
                Approve &amp; publish
              </Button>
            )}
            <Button variant="secondary" type="button" onClick={handleRequestChanges} isLoading={busy}>
              Request changes
            </Button>
          </div>
        </div>
      )}

      {status === 'published' && (
        <p className="text-sm text-slate-600">
          This version (v{version}) is published and visible to learners. Any content edit will create a new version and return it to draft for re-review.
        </p>
      )}

      <div className="space-y-3 border-t border-slate-200 pt-4">
        <h3 className="text-sm font-semibold text-slate-900">Review timeline &amp; comments</h3>
        {!history?.comments?.length ? (
          <p className="text-xs text-slate-500">No review comments yet.</p>
        ) : (
          <ul className="space-y-2">
            {history.comments.map((c) => {
              const badge = ACTION_BADGE[c.action] ?? { tone: 'gray', label: c.action }
              return (
                <li key={c.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                      <span className="font-medium text-slate-900">{c.author?.name ?? 'Admin'}</span>
                      <span className="text-xs text-slate-500">v{c.version}</span>
                    </div>
                    <span className="text-xs text-slate-500">{formatDateTime(c.createdAt)}</span>
                  </div>
                  {c.body && <p className="mt-1.5 whitespace-pre-line text-slate-700">{c.body}</p>}
                </li>
              )
            })}
          </ul>
        )}

        <form onSubmit={handleAddComment} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <TextArea
              label="Add comment"
              rows={2}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Write a note for authors or reviewers…"
            />
          </div>
          <Button variant="secondary" type="submit" isLoading={busy}>
            Post comment
          </Button>
        </form>
      </div>

      <VersionHistory revisions={history?.revisions ?? []} />
    </section>
  )
}
