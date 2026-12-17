import { LoginForm } from '../features/auth/components/LoginForm'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function LoginPage() {
  useDocumentTitle('Log in')
  return (
    <>
      <h2 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back</h2>
      <p className="mt-2 mb-8 text-sm text-slate-600">Log in to continue your preparedness training.</p>
      <LoginForm />
    </>
  )
}
