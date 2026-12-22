import { useCallback, useState } from 'react'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { ResponsiveTable } from '../components/ui/ResponsiveTable'
import { Select } from '../components/ui/Select'
import { TextField } from '../components/ui/TextField'
import { ROLES } from '../constants/roles'
import { useAuth } from '../features/auth/useAuth'
import { preparednessApi } from '../features/preparedness/api/preparednessApi'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const DRILL_TYPE_OPTIONS = [
  { value: 'fire', label: 'Fire' },
  { value: 'earthquake', label: 'Earthquake' },
  { value: 'flood', label: 'Flood' },
  { value: 'cyclone', label: 'Cyclone' },
  { value: 'medical', label: 'Medical' },
  { value: 'lockdown', label: 'Lockdown' },
  { value: 'other', label: 'Other' },
]

export function DrillsPage() {
  useDocumentTitle('Preparedness Drills')
  const { user } = useAuth()
  const isAdmin = user.role === ROLES.SUPER_ADMIN || user.role === ROLES.INSTITUTION_ADMIN
  const [refresh, setRefresh] = useState(0)
  const [title, setTitle] = useState('')
  const [type, setType] = useState('fire')
  const [scheduledDate, setScheduledDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(
    (signal) => {
        void refresh
        return preparednessApi.listDrills({ page: 1, limit: 50 }, signal)
    },
    [refresh],
  )
  const { data, error, isLoading } = useApiData(load)

  const handleSchedule = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      await preparednessApi.createDrill({ title, type, scheduledDate, classes: [] })
      setTitle('')
      setScheduledDate('')
      setRefresh((n) => n + 1)
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (isLoading && !data) return <FullPageLoader label="Loading drills…" />

  const drills = data?.drills ?? []
  const columns = [
    { key: 'title', label: 'Drill', render: (d) => <span className="font-medium text-slate-900">{d.title}</span> },
    { key: 'type', label: 'Type', render: (d) => <span className="capitalize">{d.type}</span> },
    { key: 'date', label: 'Date', render: (d) => new Date(d.scheduledDate).toLocaleDateString() },
    { key: 'status', label: 'Status', render: (d) => <span className="capitalize">{d.status}</span> },
    { key: 'time', label: 'Evac. time', render: (d) => (d.evacuationTimeSeconds != null ? `${d.evacuationTimeSeconds}s` : '—') },
    { key: 'headcount', label: 'Headcount', render: (d) => d.headcount ?? '—' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold tracking-[0.12em] text-alert-700 uppercase">Preparedness</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Safety Drills</h1>
        </div>
        {isAdmin && (
          <a
            href={preparednessApi.exportDrillsCsvUrl()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700"
          >
            Export CSV
          </a>
        )}
      </div>

      {error && <Alert variant="error">{error.message}</Alert>}

      {isAdmin && (
        <form onSubmit={handleSchedule} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
          <TextField label="Drill title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <Select label="Type" value={type} onChange={(e) => setType(e.target.value)} options={DRILL_TYPE_OPTIONS} />
          <TextField label="Date" type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} required />
          <div className="flex items-end">
            <Button type="submit" isLoading={saving} className="w-full">
              Schedule drill
            </Button>
          </div>
          {formError && (
            <div className="sm:col-span-4">
              <Alert variant="error">{formError}</Alert>
            </div>
          )}
        </form>
      )}

      <ResponsiveTable columns={columns} rows={drills} rowKey={(d) => d._id ?? d.id} emptyMessage="No drills scheduled yet." />
    </div>
  )
}
