import { useEffect, useState } from 'react'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { assignmentsApi } from '../services/assignmentsApi'

export function AssignmentsPage() {
  const { user } = useAuth()
  const isStaff = user.role === ROLES.TEACHER || user.role === ROLES.INSTITUTION_ADMIN
  const [items, setItems] = useState([])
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
      <h1 className="text-2xl font-bold text-slate-900">Assignments</h1>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">No assignments found.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b bg-slate-50">
              <tr>
                <th className="px-4 py-2">Class</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2">Due</th>
                <th className="px-4 py-2">{isStaff ? 'Completion' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a._id} className="border-b">
                  <td className="px-4 py-2">{a.className || a.classId}</td>
                  <td className="px-4 py-2">{a.contentType}</td>
                  <td className="px-4 py-2">{a.dueAt ? new Date(a.dueAt).toLocaleDateString() : 'None'}</td>
                  <td className="px-4 py-2">
                    {isStaff
                      ? `${a.completedCount}/${a.totalStudents} (${a.completionRatePct}%)`
                      : a.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
