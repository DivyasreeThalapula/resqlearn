import { StatCard } from '../../../components/ui/StatCard'

/** Totals for one institution, from GET /institutions/:id/stats. */
export function InstitutionStats({ stats, showAdmins = false }) {
  const activeUsers = stats && stats.teachers.active + stats.students.active + (showAdmins ? stats.institutionAdmins.active : 0)
  const inactiveUsers =
    stats && stats.teachers.inactive + stats.students.inactive + (showAdmins ? stats.institutionAdmins.inactive : 0)

  return (
    <div className={`grid gap-4 sm:grid-cols-2 ${showAdmins ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
      {showAdmins && <StatCard label="Administrators" value={stats?.institutionAdmins.total} icon="shield" tone="slate" />}
      <StatCard label="Teachers" value={stats?.teachers.total} icon="graduation" tone="brand" />
      <StatCard label="Students" value={stats?.students.total} icon="users" tone="sky" />
      <StatCard label="Active users" value={activeUsers} icon="checkCircle" tone="emerald" />
      <StatCard label="Inactive users" value={inactiveUsers} icon="lock" tone="amber" />
    </div>
  )
}
