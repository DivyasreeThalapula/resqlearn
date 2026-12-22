import { Logo } from './Logo'
import { Spinner } from './Spinner'

/**
 * A calm loading state. Inside a page it fills the content area; with
 * `fullscreen` (app start-up, session check) it fills the window and shows
 * the logo.
 */
export function FullPageLoader({ label = 'Loading…', fullscreen = false }) {
  return (
    <div
      className={`animate-fade-in flex flex-col items-center justify-center gap-4 ${fullscreen ? 'min-h-svh' : 'min-h-[45svh]'}`}
      role="status"
    >
      {fullscreen && <Logo />}
      <div className="flex items-center gap-3 rounded-full bg-white px-4 py-2 text-slate-600 shadow-sm ring-1 ring-slate-200">
        <Spinner className="size-5 text-brand-600" />
        <span className="text-sm font-bold">{label}</span>
      </div>
    </div>
  )
}
