import { Link, Outlet } from 'react-router-dom'
import { Logo } from '../components/ui/Logo'
import { Select } from '../components/ui/Select'
import { SUPPORTED_LANGUAGES } from '../i18n/languages'
import { useI18n } from '../i18n/useI18n'

const HIGHLIGHTS = ['authLayout.highlight1', 'authLayout.highlight2', 'authLayout.highlight3']

/** Shown only once there is more than one language to choose from (decision D9). */
function LanguageSwitcher() {
  const { t, language, setLanguage } = useI18n()
  if (SUPPORTED_LANGUAGES.length < 2) return null
  return (
    <Select
      label={t('common.language')}
      className="mb-6 w-48"
      value={language}
      options={SUPPORTED_LANGUAGES.map((l) => ({ value: l.code, label: l.nativeName }))}
      onChange={(event) => setLanguage(event.target.value).catch(() => {})}
    />
  )
}

export function AuthLayout() {
  const { t } = useI18n()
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
            {t('common.tagline')}
          </p>
          <h1 className="mt-4 text-4xl leading-tight font-bold">
            {t('authLayout.headline')}
          </h1>
          <ul className="mt-8 space-y-4 text-brand-100">
            {HIGHLIGHTS.map((key) => (
              <li key={key} className="flex gap-3">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-alert-500" aria-hidden="true" />
                {t(key)}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-brand-200">
          {t('common.copyright', { year: new Date().getFullYear() })} ·{' '}
          <Link to="/privacy" className="font-semibold text-white underline-offset-2 hover:underline">
            {t('common.privacyNotice')}
          </Link>
        </p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
            <p className="mt-2 text-sm font-medium text-slate-500">{t('common.tagline')}</p>
          </div>
          <LanguageSwitcher />
          <Outlet />
          {/* The side panel (with its link) is hidden on small screens. */}
          <p className="mt-10 text-center text-sm lg:hidden">
            <Link to="/privacy" className="font-semibold text-brand-600 hover:text-brand-700">
              {t('common.privacyNotice')}
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}
