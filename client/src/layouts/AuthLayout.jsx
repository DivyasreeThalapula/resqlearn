import { Link, Outlet } from 'react-router-dom'
import { Icon } from '../components/ui/Icon'
import { Illustration } from '../components/ui/Illustration'
import { Logo } from '../components/ui/Logo'
import { Select } from '../components/ui/Select'
import { SUPPORTED_LANGUAGES } from '../i18n/languages'
import { useI18n } from '../i18n/useI18n'

const HIGHLIGHTS = [
  { key: 'authLayout.highlight1', icon: 'book' },
  { key: 'authLayout.highlight2', icon: 'compass' },
  { key: 'authLayout.highlight3', icon: 'shieldCheck' },
]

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
    <div className="flex min-h-svh bg-slate-50">
      <aside className="relative hidden w-[44%] max-w-[640px] flex-col justify-between overflow-hidden bg-brand-50 p-12 lg:flex xl:p-14">
        <span className="pointer-events-none absolute -top-32 -right-24 size-96 rounded-full bg-brand-100" aria-hidden="true" />
        <span className="pointer-events-none absolute -bottom-40 -left-24 size-[28rem] rounded-full bg-white/70" aria-hidden="true" />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative">
          <Illustration name="learning" className="mx-auto h-56 w-full max-w-md" />
          <p className="mt-8 text-xs font-extrabold tracking-[0.14em] text-alert-700 uppercase">{t('common.tagline')}</p>
          <h1 className="mt-3 text-[2.15rem] leading-tight font-black text-slate-900">{t('authLayout.headline')}</h1>
          <ul className="mt-7 space-y-3.5">
            {HIGHLIGHTS.map(({ key, icon }) => (
              <li key={key} className="flex items-start gap-3 text-slate-700">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm">
                  <Icon name={icon} className="size-4.5" />
                </span>
                <span className="font-semibold">{t(key)}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm font-semibold text-slate-600">
          {t('common.copyright', { year: new Date().getFullYear() })} ·{' '}
          <Link to="/privacy" className="font-bold text-brand-700 underline-offset-2 hover:underline">
            {t('common.privacyNotice')}
          </Link>
        </p>
      </aside>

      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center sm:px-6 sm:py-12">
        <div className="w-full max-w-md">
          <div className="mb-7 flex flex-col items-center text-center lg:hidden">
            <Logo />
            <p className="mt-2 text-sm font-bold text-slate-500">{t('common.tagline')}</p>
          </div>
          <LanguageSwitcher />
          <div className="animate-rise-in rounded-3xl border border-slate-200/80 bg-white p-6 shadow-md sm:p-8">
            <Outlet />
          </div>
          {/* The side panel (with its link) is hidden on small screens. */}
          <p className="mt-8 text-center text-sm lg:hidden">
            <Link to="/privacy" className="font-bold text-brand-700 hover:text-brand-800">
              {t('common.privacyNotice')}
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}
