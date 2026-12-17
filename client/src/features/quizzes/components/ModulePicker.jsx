import { useCallback, useState } from 'react'
import { Select } from '../../../components/ui/Select'
import { TextField } from '../../../components/ui/TextField'
import { useApiData } from '../../../hooks/useApiData'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { learningApi } from '../../learning/api/learningApi'

/** Search the learning modules this user manages and pick one. */
export function ModulePicker({ value, onChange, error }) {
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim())
  const load = useCallback((signal) => learningApi.list({ search: debounced, limit: 50 }, signal), [debounced])
  const { data, isLoading } = useApiData(load)
  const modules = (data?.modules ?? []).filter((m) => m.canManage)
  const options = [
    { value: '', label: isLoading && !data ? 'Loading…' : modules.length ? 'Choose a module…' : 'No modules you manage match' },
    ...modules.map((m) => ({ value: m.id, label: `${m.title}${m.scope === 'global' ? ' (global)' : ''}${m.status === 'draft' ? ' – draft' : ''}` })),
  ]
  if (value && !modules.some((m) => m.id === value)) options.push({ value, label: 'Selected module' })

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField label="Find module" type="search" placeholder="Module title" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Select label="Learning module" options={options} value={value} onChange={(e) => onChange(e.target.value)} error={error} />
    </div>
  )
}
