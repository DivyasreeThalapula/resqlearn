import { useEffect, useState } from 'react'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
import { SkeletonCards } from '../components/ui/Skeleton'
import { hazardStyle } from '../features/learning/constants'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { certificatesApi } from '../services/certificatesApi'

function CertificateCard({ certificate: c }) {
  const { iconName, colors, label } = hazardStyle(c.hazardCategory)
  return (
    <article className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-2 shadow-sm break-inside-avoid print:shadow-none">
      <div className="relative h-full rounded-[1.25rem] border-2 border-dashed border-alert-200 bg-gradient-to-br from-alert-50/70 to-white p-6">
        <span className="absolute -top-10 -right-10 size-32 rounded-full bg-alert-100/70" aria-hidden="true" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold tracking-[0.14em] text-alert-700 uppercase">Certificate of completion</p>
            <h2 className="mt-2 text-xl leading-snug font-black text-slate-900">{c.moduleTitle}</h2>
          </div>
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-alert-300 text-alert-900 shadow-sm ring-4 ring-white">
            <Icon name="award" className="size-7" />
          </span>
        </div>
        <div className="relative mt-6 flex flex-wrap items-end justify-between gap-3 text-sm">
          <div className="space-y-1">
            {c.hazardCategory && (
              <p className={`inline-flex items-center gap-1.5 font-bold ${colors.text}`}>
                <Icon name={iconName} className="size-4" />
                {label}
              </p>
            )}
            <p className="font-semibold text-slate-600">Issued {new Date(c.issuedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
          {c.verificationCode && (
            <p className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs text-slate-700 ring-1 ring-slate-200">Code: {c.verificationCode}</p>
          )}
        </div>
      </div>
    </article>
  )
}

export function CertificatesPage() {
  useDocumentTitle('Certificates')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    certificatesApi
      .mine()
      .then((d) => active && setData(d))
      .catch((err) => active && setError(err.message))
    return () => {
      active = false
    }
  }, [])

  const certificates = data?.certificates ?? []
  const badges = (data?.badges ?? []).filter((b) => b.earned !== false)

  return (
    <div className="space-y-7">
      <div className="print:hidden">
        <PageHeader
          title="Certificates & badges"
          icon="award"
          description="Complete a module and pass its published quiz to earn a certificate. Anyone can check a certificate with its code."
          actions={
            certificates.length > 0 && (
              <Button variant="secondary" icon="download" onClick={() => window.print()}>
                Print certificates
              </Button>
            )
          }
        />
      </div>
      {error && <Alert variant="error">{error}</Alert>}

      {!data && !error ? (
        <SkeletonCards count={2} className="grid gap-5 md:grid-cols-2" label="Loading certificates" />
      ) : certificates.length === 0 ? (
        <EmptyState
          illustration="celebrate"
          title="No certificates yet"
          message="Complete a module and pass its published quiz to earn a certificate."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {certificates.map((c) => (
            <CertificateCard key={c.id} certificate={c} />
          ))}
        </div>
      )}

      {badges.length > 0 && (
        <section aria-labelledby="badges-heading" className="print:hidden">
          <h2 id="badges-heading" className="text-xl font-extrabold text-slate-900">
            Hazard badges
          </h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {badges.map((b) => {
              const { iconName, colors, label } = hazardStyle(b.hazard)
              return (
                <li key={b.hazard} className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white py-2 pr-4 pl-2 shadow-sm">
                  <span className={`flex size-10 items-center justify-center rounded-full ${colors.bg} ${colors.icon}`}>
                    <Icon name={iconName} className="size-5" />
                  </span>
                  <span>
                    <span className="block font-extrabold text-slate-900">{label}</span>
                    <span className="block text-xs font-semibold text-slate-500">
                      {b.completedModules} {b.completedModules === 1 ? 'module' : 'modules'} completed
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
