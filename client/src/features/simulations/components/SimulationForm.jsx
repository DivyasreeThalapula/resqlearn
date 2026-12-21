import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { TextArea } from '../../../components/ui/TextArea'
import { TextField } from '../../../components/ui/TextField'
import { ModulePicker } from '../../quizzes/components/ModulePicker'
import { SourceReferencesEditor } from '../../review/components/SourceReferencesEditor'
import { sanitizeSourceReferences } from '../../review/sourceReferences'
import { SIMULATION_LIMITS as L } from '../constants'
import { buildSimulationPayload, validateSimulationForm } from '../validation'

export function SimulationForm({ simulation, defaultModuleId = '', onSubmit, onCancel, submitLabel = 'Save simulation' }) {
  const isNew = !simulation
  const [values, setValues] = useState({
    learningModule: simulation?.learningModule ?? defaultModuleId,
    title: simulation?.title ?? '',
    description: simulation?.description ?? '',
    maxRuns: simulation?.maxRuns ?? 3,
    sourceReferences: simulation?.sourceReferences ?? [],
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const set = (field) => (value) => {
    setValues((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: '' }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const nextErrors = validateSimulationForm(values, { isNew })
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }
    setIsSubmitting(true)
    setServerError('')
    try {
      await onSubmit({
        ...buildSimulationPayload(values, { isNew }),
        sourceReferences: sanitizeSourceReferences(values.sourceReferences),
      })
    } catch (err) {
      if (Object.keys(err.fieldErrors ?? {}).length > 0) setErrors(err.fieldErrors)
      setServerError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {serverError && <Alert variant="error">{serverError}</Alert>}

      {isNew && (
        <div className="space-y-1.5">
          <ModulePicker value={values.learningModule} onChange={set('learningModule')} error={errors.learningModule} />
          <p className="text-xs text-slate-500">
            The simulation inherits its audience (global or institution) from the chosen learning module.
          </p>
        </div>
      )}

      <TextField
        label="Title"
        value={values.title}
        onChange={(e) => set('title')(e.target.value)}
        error={errors.title}
        maxLength={L.titleMax}
        required
      />

      <TextArea
        label="Description (optional)"
        rows={3}
        value={values.description}
        onChange={(e) => set('description')(e.target.value)}
        error={errors.description}
        maxLength={L.descriptionMax}
      />

      <div className="max-w-xs">
        <TextField
          label="Maximum runs per learner"
          type="number"
          min={1}
          max={L.maxRunsMax}
          value={values.maxRuns}
          onChange={(e) => set('maxRuns')(e.target.value)}
          error={errors.maxRuns}
          required
        />
      </div>

      <SourceReferencesEditor
        references={values.sourceReferences}
        onChange={(refs) => set('sourceReferences')(refs)}
      />

      <div className="flex flex-wrap gap-3 pt-2">
        <Button type="submit" isLoading={isSubmitting} loadingText="Saving…">
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="secondary" type="button" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
