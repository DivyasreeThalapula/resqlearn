import { LearnerDashboard } from '../features/learner/LearnerDashboard'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** "My learning": the learner home, for teachers (students see it on their dashboard). */
export function LearnerHomePage() {
  useDocumentTitle('My learning')
  return <LearnerDashboard />
}
