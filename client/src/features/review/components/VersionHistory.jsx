import { formatDateTime } from '../../quizzes/constants'

/** Displays append-only content revision snapshots for managers and reviewers. */
export function VersionHistory({ revisions = [] }) {
  if (revisions.length === 0) return null

  return (
    <div className="space-y-3 border-t border-slate-200 pt-4">
      <h3 className="text-sm font-semibold text-slate-900">Version history ({revisions.length})</h3>
      <ol className="space-y-2">
        {revisions.map((rev) => (
          <li key={rev.id ?? rev.version} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">
                v{rev.version} {rev.changeSummary ? `· ${rev.changeSummary}` : ''}
              </span>
              <span className="text-xs text-slate-500">
                {rev.createdBy?.name ?? 'System'} · {formatDateTime(rev.createdAt)}
              </span>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-brand-700 hover:underline">
                View snapshot
              </summary>
              <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-white p-2.5 text-xs text-slate-700 ring-1 ring-slate-200">
                {JSON.stringify(rev.snapshot, null, 2)}
              </pre>
            </details>
          </li>
        ))}
      </ol>
    </div>
  )
}
