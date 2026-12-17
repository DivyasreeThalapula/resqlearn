import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { TextArea } from '../../../components/ui/TextArea'
import { TextField } from '../../../components/ui/TextField'
import { OPTION_LETTERS, QUIZ_LIMITS } from '../constants'
import { validateQuestion } from '../validation'

const toValues = (question) => ({
  text: question?.text ?? '',
  options: question?.options.map((o) => o.text) ?? ['', '', '', ''],
  correctOptionIndex: question?.correctOptionIndex ?? null,
  explanation: question?.explanation ?? '',
  marks: String(question?.marks ?? 1),
})

/** One question: four options, exactly one marked correct, an explanation and marks. */
export function QuestionForm({ question, onSubmit, onCancel, submitLabel }) {
  const [values, setValues] = useState(() => toValues(question))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const clear = (key) => errors[key] && setErrors((current) => ({ ...current, [key]: undefined }))
  const setOption = (index, text) => {
    setValues((current) => ({ ...current, options: current.options.map((o, i) => (i === index ? text : o)) }))
    clear(`options.${index}`)
    clear('options')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    const validationErrors = validateQuestion(values)
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    const payload = {
      text: values.text.trim(),
      options: values.options.map((o) => o.trim()),
      correctOptionIndex: values.correctOptionIndex,
      explanation: values.explanation.trim(),
      marks: Number(values.marks),
    }
    setIsSubmitting(true)
    try {
      await onSubmit(payload)
    } catch (error) {
      setErrors(error.fieldErrors ?? {})
      setFormError(error.message)
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && <Alert variant="error">{formError}</Alert>}
      <TextArea
        label="Question"
        rows={3}
        maxLength={QUIZ_LIMITS.questionMax}
        value={values.text}
        error={errors.text}
        onChange={(e) => {
          setValues((c) => ({ ...c, text: e.target.value }))
          clear('text')
        }}
      />

      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Answer options (select the correct one)</legend>
        {errors.options && <p className="mt-1 text-sm text-red-600">{errors.options}</p>}
        {errors.correctOptionIndex && <p className="mt-1 text-sm text-red-600">{errors.correctOptionIndex}</p>}
        <div className="mt-2 space-y-3">
          {values.options.map((option, index) => (
            <div key={index} className="flex items-start gap-3">
              <label className="mt-3 flex shrink-0 items-center gap-2 text-sm font-semibold text-slate-700">
                <input
                  type="radio"
                  name="correctOption"
                  checked={values.correctOptionIndex === index}
                  onChange={() => {
                    setValues((c) => ({ ...c, correctOptionIndex: index }))
                    clear('correctOptionIndex')
                  }}
                  className="size-4 border-slate-300 text-emerald-600"
                  aria-label={`Option ${OPTION_LETTERS[index]} is correct`}
                />
                {OPTION_LETTERS[index]}
              </label>
              <div className="flex-1">
                <TextField
                  label={`Option ${OPTION_LETTERS[index]}`}
                  maxLength={QUIZ_LIMITS.optionMax}
                  value={option}
                  error={errors[`options.${index}`]}
                  onChange={(e) => setOption(index, e.target.value)}
                />
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <TextArea
        label="Explanation (shown to learners after they submit)"
        rows={3}
        maxLength={QUIZ_LIMITS.explanationMax}
        value={values.explanation}
        error={errors.explanation}
        onChange={(e) => {
          setValues((c) => ({ ...c, explanation: e.target.value }))
          clear('explanation')
        }}
      />
      <div className="max-w-40">
        <TextField
          label="Marks"
          type="number"
          min={1}
          max={QUIZ_LIMITS.marksMax}
          value={values.marks}
          error={errors.marks}
          onChange={(e) => {
            setValues((c) => ({ ...c, marks: e.target.value }))
            clear('marks')
          }}
        />
      </div>
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingText="Saving…">
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
