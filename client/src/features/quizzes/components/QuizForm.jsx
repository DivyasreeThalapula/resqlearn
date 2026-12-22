import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { TextArea } from '../../../components/ui/TextArea'
import { TextField } from '../../../components/ui/TextField'
import { QUIZ_LIMITS } from '../constants'
import { SourceReferencesEditor } from '../../review/components/SourceReferencesEditor'
import { sanitizeSourceReferences } from '../../review/sourceReferences'
import { validateQuiz } from '../validation'
import { ModulePicker } from './ModulePicker'
import { LanguageSelect } from '../../../i18n/LanguageSelect'

const toValues = (quiz, moduleId) => ({
  learningModule: quiz?.learningModule ?? moduleId ?? '',
  title: quiz?.title ?? '',
  description: quiz?.description ?? '',
  timeLimitMinutes: quiz?.timeLimitMinutes ? String(quiz.timeLimitMinutes) : '',
  passingScore: String(quiz?.passingScore ?? 60),
  maxAttempts: String(quiz?.maxAttempts ?? 3),
  sourceReferences: quiz?.sourceReferences ?? [],
  // New quizzes take their module's language on the server unless one is chosen.
  language: quiz?.language ?? '',
})

/**
 * Create or edit a quiz. The quiz's audience (global or institution) always
 * comes from its learning module, so there is no audience choice here.
 * `isLocked`: learners have attempted it, so scoring settings can't change.
 */
export function QuizForm({ quiz, defaultModuleId, isLocked = false, onSubmit, onCancel, submitLabel }) {
  const isNew = !quiz
  const [values, setValues] = useState(() => toValues(quiz, defaultModuleId))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const set = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }))
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }))
  }
  const field = (key) => ({ name: key, value: values[key], error: errors[key], onChange: (e) => set(key, e.target.value) })

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    const validationErrors = validateQuiz(values, { needsModule: isNew })
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      sourceReferences: sanitizeSourceReferences(values.sourceReferences),
      ...(values.language && { language: values.language }),
    }
    if (!isLocked) {
      payload.timeLimitMinutes = values.timeLimitMinutes === '' ? null : Number(values.timeLimitMinutes)
      payload.passingScore = Number(values.passingScore)
      payload.maxAttempts = Number(values.maxAttempts)
    }
    if (isNew) {
      payload.learningModule = values.learningModule
      if (!payload.description) delete payload.description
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
      {isNew && (
        <fieldset className="space-y-2 rounded-xl border border-slate-200 p-4">
          <legend className="px-1 text-sm font-semibold text-slate-900">Learning module</legend>
          <p className="text-sm text-slate-600">The quiz is shown with this module, to the same learners.</p>
          <ModulePicker value={values.learningModule} onChange={(id) => set('learningModule', id)} error={errors.learningModule} />
        </fieldset>
      )}
      <TextField label="Quiz title" maxLength={QUIZ_LIMITS.titleMax} {...field('title')} />
      <TextArea label="Instructions or description (optional)" rows={3} maxLength={QUIZ_LIMITS.descriptionMax} {...field('description')} />
      <LanguageSelect className="sm:w-64" label="Content language" allowAll={isNew} emptyLabel="Same as its module" {...field('language')} />
      {isLocked && (
        <Alert variant="info">Learners have attempted this quiz, so its time limit, passing score and attempts can't change.</Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Time limit (minutes)" type="number" min={1} max={QUIZ_LIMITS.timeLimitMax} placeholder="No limit" hint="Leave empty for no limit." disabled={isLocked} {...field('timeLimitMinutes')} />
        <TextField label="Passing score (%)" type="number" min={1} max={100} disabled={isLocked} {...field('passingScore')} />
        <TextField label="Maximum attempts" type="number" min={1} max={QUIZ_LIMITS.maxAttemptsMax} disabled={isLocked} {...field('maxAttempts')} />
      </div>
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
