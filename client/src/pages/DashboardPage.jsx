import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { LearnerDashboard } from '../features/learner/LearnerDashboard'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { InstitutionAdminDashboard } from './InstitutionAdminDashboard'
import { SuperAdminDashboard } from './SuperAdminDashboard'
import { TeacherDashboardPage } from './TeacherDashboardPage'

function LearnerHome() {
  useDocumentTitle('Dashboard')
  return <LearnerDashboard />
}

export function DashboardPage() {
  const { user } = useAuth()
  if (user.role === ROLES.SUPER_ADMIN) return <SuperAdminDashboard />
  if (user.role === ROLES.INSTITUTION_ADMIN) return <InstitutionAdminDashboard />
  if (user.role === ROLES.TEACHER) return <TeacherDashboardPage />
  return <LearnerHome />
}
