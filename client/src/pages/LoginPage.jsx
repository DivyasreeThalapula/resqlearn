import { LoginForm } from '../features/auth/components/LoginForm'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../i18n/useI18n'

export function LoginPage() {
  const { t } = useI18n()
  useDocumentTitle(t('login.pageTitle'))
  return (
    <>
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('login.heading')}</h2>
      <p className="mt-2 mb-8 text-sm text-slate-600">{t('login.intro')}</p>
      <LoginForm />
    </>
  )
}
