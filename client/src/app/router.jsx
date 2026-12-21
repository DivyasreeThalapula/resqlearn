import { createBrowserRouter, Navigate } from 'react-router-dom'
import { ROLES } from '../constants/roles'
import { AppLayout } from '../layouts/AppLayout'
import { RouteErrorPage } from '../features/errors/RouteErrorPage'
import { AuthLayout } from '../layouts/AuthLayout'
import { AcceptPrivacyNoticePage } from '../pages/AcceptPrivacyNoticePage'
import { ChangePasswordPage } from '../pages/ChangePasswordPage'
import { CreateInstitutionPage } from '../pages/CreateInstitutionPage'
import { DashboardPage } from '../pages/DashboardPage'
import { InstitutionDetailPage } from '../pages/InstitutionDetailPage'
import { LearnPage } from '../pages/LearnPage'
import { LessonPage } from '../pages/LessonPage'
import { ManageModulesPage } from '../pages/ManageModulesPage'
import { ModuleEditorPage } from '../pages/ModuleEditorPage'
import { ModulePage } from '../pages/ModulePage'
import { ManageQuizzesPage } from '../pages/ManageQuizzesPage'
import { ManageSimulationsPage } from '../pages/ManageSimulationsPage'
import { QuizAttemptPage } from '../pages/QuizAttemptPage'
import { QuizDetailPage } from '../pages/QuizDetailPage'
import { QuizEditorPage } from '../pages/QuizEditorPage'
import { QuizHistoryPage } from '../pages/QuizHistoryPage'
import { QuizResultsPage } from '../pages/QuizResultsPage'
import { QuizzesPage } from '../pages/QuizzesPage'
import { SimulationDetailPage } from '../pages/SimulationDetailPage'
import { SimulationEditorPage } from '../pages/SimulationEditorPage'
import { SimulationHistoryPage } from '../pages/SimulationHistoryPage'
import { SimulationResultsPage } from '../pages/SimulationResultsPage'
import { SimulationRunPage } from '../pages/SimulationRunPage'
import { SimulationsPage } from '../pages/SimulationsPage'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { PrivacyNoticePage } from '../pages/PrivacyNoticePage'
import { ProfilePage } from '../pages/ProfilePage'
import { RegisterPage } from '../pages/RegisterPage'
import { ReviewQueuePage } from '../pages/ReviewQueuePage'
import { ProtectedRoute } from '../routes/ProtectedRoute'
import { PublicOnlyRoute } from '../routes/PublicOnlyRoute'

export const router = createBrowserRouter([
  {
    // Any page that crashes (or fails to load after a deployment) shows a
    // friendly screen with Reload and Go to home, instead of a blank page.
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/', element: <Navigate to="/dashboard" replace /> },
      // Public, signed in or not: linked from sign-up and every page footer.
      { path: '/privacy', element: <PrivacyNoticePage /> },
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
            // Focused screen for accounts whose password was set by an administrator.
            element: <AuthLayout />,
            children: [
              { path: '/change-password', element: <ChangePasswordPage /> },
              { path: '/privacy/accept', element: <AcceptPrivacyNoticePage /> },
            ],
          },
          {
            element: <AppLayout />,
            children: [
              { path: '/dashboard', element: <DashboardPage /> },
              { path: '/profile', element: <ProfilePage /> },
              { path: '/learn', element: <LearnPage /> },
              { path: '/learn/:moduleId', element: <ModulePage /> },
              { path: '/learn/:moduleId/lessons/:lessonId', element: <LessonPage /> },
              { path: '/quizzes', element: <QuizzesPage /> },
              { path: '/quizzes/:quizId', element: <QuizDetailPage /> },
              { path: '/quiz-attempts', element: <QuizHistoryPage /> },
              { path: '/quiz-attempts/:attemptId', element: <QuizAttemptPage /> },
              { path: '/simulations', element: <SimulationsPage /> },
              { path: '/simulations/:simulationId', element: <SimulationDetailPage /> },
              { path: '/simulation-runs', element: <SimulationHistoryPage /> },
              { path: '/simulation-runs/:runId', element: <SimulationRunPage /> },
              {
                // Module management: super admins and institution admins. The API enforces this too.
                element: <ProtectedRoute roles={[ROLES.SUPER_ADMIN, ROLES.INSTITUTION_ADMIN]} />,
                children: [
                  { path: '/manage/modules', element: <ManageModulesPage /> },
                  { path: '/manage/modules/new', element: <ModuleEditorPage /> },
                  { path: '/manage/modules/:moduleId', element: <ModuleEditorPage /> },
                  { path: '/manage/quizzes', element: <ManageQuizzesPage /> },
                  { path: '/manage/quizzes/new', element: <QuizEditorPage /> },
                  { path: '/manage/quizzes/:quizId', element: <QuizEditorPage /> },
                  { path: '/manage/quizzes/:quizId/results', element: <QuizResultsPage /> },
                  { path: '/manage/simulations', element: <ManageSimulationsPage /> },
                  { path: '/manage/simulations/new', element: <SimulationEditorPage /> },
                  { path: '/manage/simulations/:simulationId', element: <SimulationEditorPage /> },
                  { path: '/manage/simulations/:simulationId/results', element: <SimulationResultsPage /> },
                  { path: '/manage/review', element: <ReviewQueuePage /> },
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
    ],
  },
])
