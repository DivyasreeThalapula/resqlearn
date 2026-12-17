import { StatCard } from '../../../components/ui/StatCard'

/** Totals for one institution, from GET /institutions/:id/stats. */
export function InstitutionStats({ stats, showAdmins = false }) {
  const activeUsers = stats && stats.teachers.active + stats.students.active + (showAdmins ? stats.institutionAdmins.active : 0)
  const inactiveUsers =
    stats && stats.teachers.inactive + stats.students.inactive + (showAdmins ? stats.institutionAdmins.inactive : 0)

  return (
    <div className={`grid gap-4 sm:grid-cols-2 ${showAdmins ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
      {showAdmins && <StatCard label="Administrators" value={stats?.institutionAdmins.total} />}
      <StatCard label="Teachers" value={stats?.teachers.total} />
      <StatCard label="Students" value={stats?.students.total} />
      <StatCard label="Active users" value={activeUsers} />
      <StatCard label="Inactive users" value={inactiveUsers} />
    </div>
  )
}
