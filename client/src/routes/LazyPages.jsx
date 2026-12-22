import { lazy, Suspense } from 'react'
import { FullPageLoader } from '../components/ui/FullPageLoader'

export const QuizAttemptPage = lazy(() => import('../pages/QuizAttemptPage'))
export const LearningModulePage = lazy(() => import('../pages/LearningModulePage'))
export const AdminReviewPage = lazy(() => import('../pages/AdminReviewPage'))
export const AuditLogPage = lazy(() => import('../pages/AuditLogPage'))

export function LazyRoute({ children }) {
  return <Suspense fallback={<FullPageLoader label="Loading page…" />}>{children}</Suspense>
}
