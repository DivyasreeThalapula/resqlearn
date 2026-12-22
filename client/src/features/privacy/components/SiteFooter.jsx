import { Link } from 'react-router-dom'
import { useI18n } from '../../../i18n/useI18n'

/** Shown on every page, so the privacy notice is always one click away. */
export function SiteFooter({ className = '' }) {
  const { t } = useI18n()
  return (
    <footer className={`border-t border-slate-200/80 py-6 text-sm text-slate-500 ${className}`}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
        <p className="font-semibold">{t('common.copyright', { year: new Date().getFullYear() })}</p>
        <Link to="/privacy" className="rounded font-bold text-brand-700 hover:text-brand-800 hover:underline">
          {t('common.privacyNotice')}
        </Link>
      </div>
    </footer>
  )
}
