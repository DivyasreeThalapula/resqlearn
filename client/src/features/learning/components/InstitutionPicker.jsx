import { useCallback, useState } from 'react'
import { Select } from '../../../components/ui/Select'
import { TextField } from '../../../components/ui/TextField'
import { useApiData } from '../../../hooks/useApiData'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { institutionsApi } from '../../institutions/api/institutionsApi'

/** Super admin: search active institutions and pick one. */
export function InstitutionPicker({ value, onChange, error }) {
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim())
  const load = useCallback(
    (signal) => institutionsApi.list({ search: debounced, status: 'active', limit: 50 }, signal),
    [debounced],
  )
  const { data, isLoading } = useApiData(load)
  const institutions = data?.institutions ?? []
  const options = [
    { value: '', label: isLoading && !data ? 'Loading…' : institutions.length ? 'Choose an institution…' : 'No matching institutions' },
    ...institutions.map((i) => ({ value: i.id, label: `${i.name} (${i.code})` })),
  ]
  // Keep the current choice selectable even if the search hides it.
  if (value && !institutions.some((i) => i.id === value)) options.push({ value, label: 'Selected institution' })

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField label="Find institution" type="search" placeholder="Name or code" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Select label="Institution" options={options} value={value} onChange={(e) => onChange(e.target.value)} error={error} />
    </div>
  )
}
