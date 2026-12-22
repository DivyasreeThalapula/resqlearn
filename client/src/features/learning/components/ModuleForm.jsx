import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Select } from '../../../components/ui/Select'
import { TextArea } from '../../../components/ui/TextArea'
import { TextField } from '../../../components/ui/TextField'
import { CATEGORIES, DIFFICULTIES, LIMITS } from '../constants'
import { SourceReferencesEditor } from '../../review/components/SourceReferencesEditor'
import { sanitizeSourceReferences } from '../../review/sourceReferences'
import { objectivesFromText, validateModule } from '../validation'
import { InstitutionPicker } from './InstitutionPicker'
import { LanguageSelect } from '../../../i18n/LanguageSelect'

const toValues = (module) => ({
  title: module?.title ?? '',
  description: module?.description ?? '',
  category: module?.category ?? '',
  difficulty: module?.difficulty ?? '',
  estimatedDuration: module ? String(module.estimatedDuration) : '',
  thumbnailUrl: module?.thumbnailUrl ?? '',
  learningObjectives: (module?.learningObjectives ?? []).join('\n'),
  sourceReferences: module?.sourceReferences ?? [],
  language: module?.language ?? 'en',
  scope: 'global',
  institution: '',
})

/**
 * Create or edit a module. `chooseAudience` (super admins creating) shows the
 * global / institution choice; institution admins never see it because the
 * server always uses their own institution.
 */
export function ModuleForm({ module, chooseAudience = false, onSubmit, onCancel, submitLabel }) {
  const [values, setValues] = useState(() => toValues(module))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isInstitutionScope = chooseAudience && values.scope === 'institution'

  const set = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }))
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }))
  }
  const field = (key) => ({ name: key, value: values[key], error: errors[key], onChange: (e) => set(key, e.target.value) })

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    const validationErrors = validateModule(values, { needsInstitution: isInstitutionScope })
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      category: values.category,
      difficulty: values.difficulty,
      estimatedDuration: Number(values.estimatedDuration),
      thumbnailUrl: values.thumbnailUrl.trim(),
      learningObjectives: objectivesFromText(values.learningObjectives),
      sourceReferences: sanitizeSourceReferences(values.sourceReferences),
      language: values.language,
    }
    if (!module && !payload.thumbnailUrl) delete payload.thumbnailUrl
    if (chooseAudience) {
      payload.scope = values.scope
      if (isInstitutionScope) payload.institution = values.institution
    }

    setIsSubmitting(true)
    try {
      await onSubmit(payload)
    } catch (error) {
      const fieldErrors = { ...error.fieldErrors }
      if (error.status === 409 && /title/i.test(error.message)) fieldErrors.title = error.message
      else setFormError(error.message)
      setErrors(fieldErrors)
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && <Alert variant="error">{formError}</Alert>}

      {chooseAudience && (
        <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4">
          <legend className="px-1 text-sm font-semibold text-slate-900">Who is this module for?</legend>
          <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
            {[
              ['global', 'Everyone (global module)'],
              ['institution', 'One institution only'],
            ].map(([value, label]) => (
              <label key={value} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="radio"
                  name="scope"
                  value={value}
                  checked={values.scope === value}
                  onChange={() => set('scope', value)}
                  className="size-4 border-slate-300 text-brand-600"
                />
                {label}
              </label>
            ))}
          </div>
          {isInstitutionScope && (
            <InstitutionPicker value={values.institution} onChange={(id) => set('institution', id)} error={errors.institution} />
          )}
        </fieldset>
      )}

      <TextField label="Title" maxLength={LIMITS.titleMax} {...field('title')} />
      <TextArea label="Description" rows={3} maxLength={LIMITS.moduleDescriptionMax} {...field('description')} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Select
          label="Disaster category"
          options={[{ value: '', label: 'Choose…' }, ...CATEGORIES.map((c) => ({ value: c.value, label: `${c.icon} ${c.label}` }))]}
          {...field('category')}
        />
        <Select label="Difficulty" options={[{ value: '', label: 'Choose…' }, ...DIFFICULTIES]} {...field('difficulty')} />
        <TextField label="Duration (minutes)" type="number" min={1} max={LIMITS.moduleDurationMax} inputMode="numeric" {...field('estimatedDuration')} />
      </div>
      <LanguageSelect className="sm:w-64" label="Content language" {...field('language')} />
      <TextArea
        label="Learning objectives (optional)"
        rows={4}
        hint={`One per line, up to ${LIMITS.objectivesMax}. E.g. "Know two ways out of every room".`}
        {...field('learningObjectives')}
      />
      <TextField label="Thumbnail image URL (optional)" type="url" placeholder="https://" {...field('thumbnailUrl')} />

      <SourceReferencesEditor
        references={values.sourceReferences}
        onChange={(refs) => set('sourceReferences', refs)}
      />

      <div className="flex justify-end gap-3">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" isLoading={isSubmitting} loadingText="Saving…">
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
