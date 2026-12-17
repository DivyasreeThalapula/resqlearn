import { Button } from '../../../components/ui/Button'
import { Logo } from '../../../components/ui/Logo'

/** Shown when we couldn't check the session because the server didn't answer. */
export function SessionErrorScreen({ onRetry }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <Logo />
      <h1 className="mt-8 text-2xl font-bold text-slate-900">We can't reach ResQLearn right now</h1>
      <p className="mt-2 max-w-md text-slate-600">
        Check your internet connection. You haven't been logged out; try again in a moment.
      </p>
      <Button className="mt-6" onClick={onRetry}>
        Try again
      </Button>
    </main>
  )
}
