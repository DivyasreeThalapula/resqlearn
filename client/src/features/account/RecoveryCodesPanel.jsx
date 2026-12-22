import { useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { useI18n } from '../../i18n/useI18n'

/** Shows recovery codes once. They exist only in this component's memory and the person's download. */
export function RecoveryCodesPanel({ codes, onDone }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  const text = `${codes.join('\n')}\n`

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'resqlearn-recovery-codes.txt'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="space-y-5" aria-labelledby="recovery-title">
      <h2 id="recovery-title" className="text-2xl font-extrabold tracking-tight text-slate-900">
        {t('mfa.recoveryTitle')}
      </h2>
      <Alert variant="warning">{t('mfa.recoveryWarning')}</Alert>
      <ul className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm text-slate-900">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={download}>
          {t('mfa.download')}
        </Button>
        <Button variant="secondary" onClick={copy}>
          {copied ? t('mfa.copied') : t('mfa.copy')}
        </Button>
      </div>
      <Button className="w-full" onClick={onDone}>
        {t('mfa.saved')}
      </Button>
    </section>
  )
}
