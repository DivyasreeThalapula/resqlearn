/** Displays authoritative source references on learner-facing content pages. */
export function SourceReferencesList({ references = [] }) {
  if (!references || references.length === 0) return null

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm" aria-labelledby="sources-heading">
      <h2 id="sources-heading" className="text-sm font-semibold tracking-wide text-slate-900 uppercase">
        Sources &amp; references
      </h2>
      <ul className="mt-3 space-y-2.5 text-sm text-slate-700">
        {references.map((ref, idx) => (
          <li key={`${ref.title}-${idx}`} className="rounded-lg bg-slate-50 px-3.5 py-2.5">
            <p className="font-medium text-slate-900">
              {ref.url ? (
                <a
                  href={ref.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-700 hover:underline"
                >
                  {ref.title}
                </a>
              ) : (
                ref.title
              )}
              {ref.year ? ` (${ref.year})` : ''}
            </p>
            <p className="text-xs text-slate-600">
              {ref.organization}
              {ref.section ? ` · ${ref.section}` : ''}
            </p>
            {ref.notes && <p className="mt-1 text-xs text-slate-500">{ref.notes}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
