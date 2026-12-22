import { Link, useNavigate } from 'react-router-dom'
import { institutionsApi } from '../features/institutions/api/institutionsApi'
import { InstitutionForm } from '../features/institutions/components/InstitutionForm'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function CreateInstitutionPage() {
  useDocumentTitle('New institution')
  const navigate = useNavigate()

  const handleCreate = async (payload) => {
    const { institution, admin } = await institutionsApi.create(payload)
    const notice = admin
      ? `${institution.name} was created with ${admin.name} as its administrator.`
      : `${institution.name} was created.`
    navigate(`/institutions/${institution.id}`, { state: { notice } })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link to="/dashboard" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
          ← Institutions
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">New institution</h1>
        <p className="mt-1 text-sm text-slate-600">
          Add a school or college and, optionally, its first administrator. Both are saved together or not at all.
        </p>
      </div>
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <InstitutionForm mode="create" onSubmit={handleCreate} onCancel={() => navigate('/dashboard')} submitLabel="Create institution" />
      </section>
    </div>
  )
}
