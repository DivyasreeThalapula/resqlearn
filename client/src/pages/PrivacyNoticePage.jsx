import { Link } from 'react-router-dom'
import { Logo } from '../components/ui/Logo'
import { PrivacyNoticeContent } from '../features/privacy/components/PrivacyNoticeContent'
import { SiteFooter } from '../features/privacy/components/SiteFooter'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** Public: readable whether or not you are signed in. */
export function PrivacyNoticePage() {
  useDocumentTitle('Privacy notice')
  return (
    <div className="flex min-h-svh flex-col bg-white">
      <header className="border-b border-slate-200">
        <div className="mx-auto max-w-3xl px-6 py-4">
          <Link to="/" aria-label="ResQLearn home">
            <Logo />
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <h1 className="mb-6 text-2xl font-extrabold tracking-tight text-slate-900">Privacy notice</h1>
        <PrivacyNoticeContent />
      </main>
      <SiteFooter />
    </div>
  )
}
