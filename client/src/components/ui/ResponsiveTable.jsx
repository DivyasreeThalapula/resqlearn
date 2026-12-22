/** Renders a table on desktop/tablet and accessible stacked cards below `md` so 360px screens never clip. */
export function ResponsiveTable({ columns, rows, rowKey, emptyMessage = 'No records to display.' }) {
  if (!rows?.length) {
    return <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{emptyMessage}</p>
  }

  return (
    <>
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <div key={rowKey(row)} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <dl className="space-y-2 text-sm">
              {columns.map((col) => (
                <div key={col.key} className="flex items-start justify-between gap-3">
                  <dt className="font-medium text-slate-500">{col.label}</dt>
                  <dd className="text-right font-medium text-slate-900">{col.render(row)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
            <tr>
              {columns.map((col) => (
                <th key={col.key} scope="col" className="px-4 py-3">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-3 text-slate-800">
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
