
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { certificatesApi } from '../services/certificatesApi'

export function VerifyCertificatePage() {
  const { code: paramCode = '' } = useParams()
  const [code, setCode] = useState(paramCode)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const runVerify = (targetCode) => {
    const normalizedCode = targetCode.trim()

    if (!normalizedCode) return

    certificatesApi
      .verify(normalizedCode)
      .then((data) => {
        setError(null)
        setResult(data)
      })
      .catch((err) => {
        setResult(null)
        setError(err.message)
      })
  }

  useEffect(() => {
    if (paramCode) {
      runVerify(paramCode)
    }
  }, [paramCode])

  const handleSubmit = (e) => {
    e.preventDefault()
    runVerify(code)
  }

  return (
    <div className="mx-auto max-w-lg space-y-6 py-12">
      <h1 className="text-2xl font-bold text-slate-900">
        Verify Certificate
      </h1>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="RESQ-XXXXXXXXXXXX"
          className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white"
        >
          Verify
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {result && (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm p-5 text-sm">
          <p className="font-semibold text-emerald-700">
            {result.valid ? 'Verified' : 'Revoked'}
          </p>
          <p className="mt-1">Module: {result.moduleTitle}</p>
          {result.institutionName && (
            <p>Institution: {result.institutionName}</p>
          )}
          <p>Issued: {new Date(result.issuedAt).toLocaleDateString()}</p>
        </div>
      )}
    </div>
  )
}
