import { useEffect, useState } from 'react'
import { certificatesApi } from '../services/certificatesApi'

export function CertificatesPage() {
  const [data, setData] = useState({ certificates: [], badges: [] })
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <h1 className="text-2xl font-bold text-slate-900">Certificates & Badges</h1>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white"
        >
          Print certificates
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      {data.certificates.length === 0 ? (
        <p className="text-sm text-slate-500">
          Complete a module and pass its published quiz to earn a certificate.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.certificates.map((c) => (
            <article key={c.id} className="rounded-lg border-2 border-brand-700 bg-white p-6">
              <p className="text-xs font-semibold tracking-wider text-brand-700 uppercase">
                Certificate of Completion
              </p>
              <h2 className="mt-2 text-xl font-bold">{c.moduleTitle}</h2>
              <p className="mt-2 text-sm text-slate-600">
                Issued: {new Date(c.issuedAt).toLocaleDateString()}
              </p>
              <p className="mt-1 font-mono text-xs text-slate-700">Code: {c.verificationCode}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
