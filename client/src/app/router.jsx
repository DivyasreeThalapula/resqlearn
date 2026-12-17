import { createBrowserRouter, Navigate } from 'react-router-dom'
import { ROLES } from '../constants/roles'
import { AppLayout } from '../layouts/AppLayout'
import { AuthLayout } from '../layouts/AuthLayout'
import { CreateInstitutionPage } from '../pages/CreateInstitutionPage'
import { DashboardPage } from '../pages/DashboardPage'
import { InstitutionDetailPage } from '../pages/InstitutionDetailPage'
import { LearnPage } from '../pages/LearnPage'
import { LessonPage } from '../pages/LessonPage'
import { ManageModulesPage } from '../pages/ManageModulesPage'
import { ModuleEditorPage } from '../pages/ModuleEditorPage'
import { ModulePage } from '../pages/ModulePage'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { RegisterPage } from '../pages/RegisterPage'
import { ProtectedRoute } from '../routes/ProtectedRoute'
import { PublicOnlyRoute } from '../routes/PublicOnlyRoute'

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/dashboard" replace /> },
  {
    element: <PublicOnlyRoute />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
        ],
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/learn', element: <LearnPage /> },
          { path: '/learn/:moduleId', element: <ModulePage /> },
          { path: '/learn/:moduleId/lessons/:lessonId', element: <LessonPage /> },
          {
            // Module management: super admins and institution admins. The API enforces this too.
            element: <ProtectedRoute roles={[ROLES.SUPER_ADMIN, ROLES.INSTITUTION_ADMIN]} />,
            children: [
              { path: '/manage/modules', element: <ManageModulesPage /> },
              { path: '/manage/modules/new', element: <ModuleEditorPage /> },
              { path: '/manage/modules/:moduleId', element: <ModuleEditorPage /> },
            ],
          },
          {
            // Super admin only. The API enforces this too; this just hides the pages.
            element: <ProtectedRoute roles={[ROLES.SUPER_ADMIN]} />,
            children: [
              { path: '/institutions/new', element: <CreateInstitutionPage /> },
              { path: '/institutions/:id', element: <InstitutionDetailPage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
