import { RegisterForm } from '../features/auth/components/RegisterForm'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function RegisterPage() {
  useDocumentTitle('Create account')
  return (
    <>
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Create your account</h2>
      <p className="mt-2 mb-8 text-sm text-slate-600">
        Join ResQLearn to learn, prepare and respond with confidence.
      </p>
      <RegisterForm />
    </>
  )
}
