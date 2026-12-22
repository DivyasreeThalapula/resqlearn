import { ButtonLink } from '../components/ui/Button'
import { Illustration } from '../components/ui/Illustration'
import { Logo } from '../components/ui/Logo'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function NotFoundPage() {
  useDocumentTitle('Page not found')
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <Logo />
      <Illustration name="compass" className="mt-8 h-36 w-48" />
      <h1 className="mt-4 text-3xl font-black text-slate-900">Page not found</h1>
      <p className="mt-2 max-w-sm text-slate-600">The page you're looking for doesn't exist. Let's get you back on track.</p>
      <ButtonLink to="/" size="lg" icon="home" className="mt-7">
        Go to ResQLearn
      </ButtonLink>
    </main>
  )
}
