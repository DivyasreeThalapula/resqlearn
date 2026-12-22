import { Button } from '../../../components/ui/Button'
import { TextField } from '../../../components/ui/TextField'

const emptyRef = () => ({
  title: '',
  organization: '',
  url: '',
  section: '',
  year: '',
  notes: '',
})

export function SourceReferencesEditor({ references = [], onChange, disabled = false }) {
  const update = (index, field, value) => {
    onChange(references.map((item, i) => (i === index ? { ...item, [field]: value } : item)))
  }

  const remove = (index) => {
    onChange(references.filter((_, i) => i !== index))
  }

  const add = () => {
    onChange([...references, emptyRef()])
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Source references ({references.length}/10)</h3>
          <p className="text-xs text-slate-500">Record NDMA or other official guidance used for this content.</p>
        </div>
        {!disabled && references.length < 10 && (
          <Button variant="secondary" type="button" onClick={add}>
            + Add reference
          </Button>
        )}
      </div>

      {references.map((ref, idx) => (
        <div key={idx} className="space-y-3 rounded-2xl border border-slate-200/80 bg-white shadow-sm p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase">Reference {idx + 1}</span>
            {!disabled && (
              <button type="button" onClick={() => remove(idx)} className="text-xs font-semibold text-red-700 hover:underline">
                Remove
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label="Title"
              disabled={disabled}
              value={ref.title ?? ''}
              onChange={(e) => update(idx, 'title', e.target.value)}
              required
            />
            <TextField
              label="Organization"
              disabled={disabled}
              value={ref.organization ?? ''}
              onChange={(e) => update(idx, 'organization', e.target.value)}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <TextField
              label="HTTPS URL (optional)"
              type="url"
              disabled={disabled}
              value={ref.url ?? ''}
              onChange={(e) => update(idx, 'url', e.target.value)}
            />
            <TextField
              label="Section (optional)"
              disabled={disabled}
              value={ref.section ?? ''}
              onChange={(e) => update(idx, 'section', e.target.value)}
            />
            <TextField
              label="Year (optional)"
              type="number"
              min={1950}
              max={2100}
              disabled={disabled}
              value={ref.year ?? ''}
              onChange={(e) => update(idx, 'year', e.target.value)}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
