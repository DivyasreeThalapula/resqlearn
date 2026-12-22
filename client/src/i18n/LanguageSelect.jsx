import { Select } from '../components/ui/Select'
import { useI18n } from './useI18n'
import { SUPPORTED_LANGUAGES } from './languages'

/**
 * Picks a content language. `allowAll` adds "All languages" (value '') for
 * catalogue filters. Only English is offered until decision D9.
 */
export function LanguageSelect({ allowAll = false, emptyLabel, className, label, ...props }) {
  const { t } = useI18n()
  const options = [
    ...(allowAll ? [{ value: '', label: emptyLabel ?? t('common.allLanguages') }] : []),
    ...SUPPORTED_LANGUAGES.map((language) => ({ value: language.code, label: language.nativeName })),
  ]
  return <Select label={label ?? t('common.language')} className={className} options={options} {...props} />
}
