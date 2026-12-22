import { createBrowserRouter, Navigate } from 'react-router-dom'
import { ROLES } from '../constants/roles'
import { AppLayout } from '../layouts/AppLayout'
import { RouteErrorPage } from '../features/errors/RouteErrorPage'
import { AuthLayout } from '../layouts/AuthLayout'
import { AcceptPrivacyNoticePage } from '../pages/AcceptPrivacyNoticePage'
import { AssignmentsPage } from '../pages/AssignmentsPage'
import { CertificatesPage } from '../pages/CertificatesPage'
import { ChangePasswordPage } from '../pages/ChangePasswordPage'
import { CreateInstitutionPage } from '../pages/CreateInstitutionPage'
import { DashboardPage } from '../pages/DashboardPage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { InstitutionDetailPage } from '../pages/InstitutionDetailPage'
import { InstitutionReportsPage } from '../pages/InstitutionReportsPage'
import { LearnPage } from '../pages/LearnPage'
import { LearnerHomePage } from '../pages/LearnerHomePage'
import { LessonPage } from '../pages/LessonPage'
import { ManageModulesPage } from '../pages/ManageModulesPage'
import { MfaSetupPage } from '../pages/MfaSetupPage'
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
import { SuperAdminReportsPage } from '../pages/SuperAdminReportsPage'
import { VerifyCertificatePage } from '../pages/VerifyCertificatePage'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { OfflineModulePage } from '../pages/OfflineModulePage'
import { OfflineModulesPage } from '../pages/OfflineModulesPage'
import { PrivacyNoticePage } from '../pages/PrivacyNoticePage'
import { ProfilePage } from '../pages/ProfilePage'
import { RegisterPage } from '../pages/RegisterPage'
import { ResetPasswordPage } from '../pages/ResetPasswordPage'
import { VerifyEmailPage } from '../pages/VerifyEmailPage'
import { ReviewQueuePage } from '../pages/ReviewQueuePage'
import { ProtectedRoute } from '../routes/ProtectedRoute'
import { PublicOnlyRoute } from '../routes/PublicOnlyRoute'

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/', element: <Navigate to="/dashboard" replace /> },
      { path: '/privacy', element: <PrivacyNoticePage /> },
      { path: '/verify', element: <VerifyCertificatePage /> },
      { path: '/verify/:code', element: <VerifyCertificatePage /> },
      {
        // Email links: they work signed in or not.
        element: <AuthLayout />,
        children: [
          { path: '/reset-password', element: <ResetPasswordPage /> },
          { path: '/verify-email', element: <VerifyEmailPage /> },
        ],
      },
      {
        element: <PublicOnlyRoute />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: '/login', element: <LoginPage /> },
              { path: '/register', element: <RegisterPage /> },
              { path: '/forgot-password', element: <ForgotPasswordPage /> },
            ],
          },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: '/change-password', element: <ChangePasswordPage /> },
              { path: '/privacy/accept', element: <AcceptPrivacyNoticePage /> },
              { path: '/mfa/setup', element: <MfaSetupPage /> },
            ],
          },
          {
            element: <AppLayout />,
            children: [
              { path: '/dashboard', element: <DashboardPage /> },
              { path: '/learner-home', element: <LearnerHomePage /> },
              { path: '/assignments', element: <AssignmentsPage /> },
              { path: '/certificates', element: <CertificatesPage /> },
              { path: '/profile', element: <ProfilePage /> },
              // Saved modules: these open without a connection (issue #15).
              { path: '/offline', element: <OfflineModulesPage /> },
              { path: '/offline/:moduleId', element: <OfflineModulePage /> },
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
                  { path: '/manage/reports', element: <InstitutionReportsPage /> },
                ],
              },
              {
                element: <ProtectedRoute roles={[ROLES.SUPER_ADMIN]} />,
                children: [
                  { path: '/institutions/new', element: <CreateInstitutionPage /> },
                  { path: '/institutions/:id', element: <InstitutionDetailPage /> },
                  { path: '/reports/platform', element: <SuperAdminReportsPage /> },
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
