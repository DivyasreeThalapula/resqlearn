import { EmptyState } from './EmptyState'

/** Renders a table on desktop/tablet and accessible stacked cards below `md` so 360px screens never clip. */
export function ResponsiveTable({ columns, rows, rowKey, emptyMessage = 'No records to display.', caption }) {
  if (!rows?.length) {
    return <EmptyState compact title="Nothing to show yet" message={emptyMessage} />
  }

  return (
    <>
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <dl className="space-y-2.5 text-sm">
              {columns.map((col) => (
                <div key={col.key} className="flex items-start justify-between gap-3">
                  <dt className="font-bold text-slate-500">{col.label}</dt>
                  <dd className="text-right font-semibold text-slate-900">{col.render(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm md:block">
        <table className="min-w-full text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-left">
              {columns.map((col) => (
                <th key={col.key} scope="col" className="px-5 py-3 text-xs font-extrabold tracking-wide text-slate-600 uppercase">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="transition-colors hover:bg-brand-50/40">
                {columns.map((col) => (
                  <td key={col.key} className="px-5 py-3.5 text-slate-800">
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
