import { Link } from 'react-router-dom'
import { Logo } from '../components/ui/Logo'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function NotFoundPage() {
  useDocumentTitle('Page not found')
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <Logo />
      <h1 className="mt-8 text-3xl font-bold text-slate-900">Page not found</h1>
      <p className="mt-2 text-slate-600">The page you're looking for doesn't exist.</p>
      <Link to="/" className="mt-6 font-semibold text-brand-600 hover:text-brand-700">
        Go to ResQLearn
      </Link>
    </main>
  )
}
