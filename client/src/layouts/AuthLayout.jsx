import { Link, Outlet } from 'react-router-dom'
import { Logo } from '../components/ui/Logo'

const HIGHLIGHTS = [
  'Learn how to stay safe during floods, earthquakes, fires and cyclones.',
  'Practise emergency decisions in realistic, interactive scenarios.',
  'Help your school or college become better prepared.',
]

export function AuthLayout() {
  return (
    <div className="flex min-h-svh">
      <aside className="relative hidden w-5/12 flex-col justify-between overflow-hidden bg-brand-900 p-12 text-white lg:flex">
        <div
          className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-brand-600/40 blur-3xl"
          aria-hidden="true"
        />
        <Logo inverted />
        <div className="relative">
          <p className="text-sm font-semibold tracking-widest text-alert-100 uppercase">
            Learn. Prepare. Respond.
          </p>
          <h1 className="mt-4 text-4xl leading-tight font-bold">
            Disaster preparedness education for schools and colleges.
          </h1>
          <ul className="mt-8 space-y-4 text-brand-100">
            {HIGHLIGHTS.map((text) => (
              <li key={text} className="flex gap-3">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-alert-500" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-brand-200">
          © {new Date().getFullYear()} ResQLearn ·{' '}
          <Link to="/privacy" className="font-semibold text-white underline-offset-2 hover:underline">
            Privacy notice
          </Link>
        </p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
            <p className="mt-2 text-sm font-medium text-slate-500">Learn. Prepare. Respond.</p>
          </div>
          <Outlet />
          {/* The side panel (with its link) is hidden on small screens. */}
          <p className="mt-10 text-center text-sm lg:hidden">
            <Link to="/privacy" className="font-semibold text-brand-600 hover:text-brand-700">
              Privacy notice
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}
