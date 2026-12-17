import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Select } from '../../../components/ui/Select'
import { TextArea } from '../../../components/ui/TextArea'
import { TextField } from '../../../components/ui/TextField'
import { CONTENT_TYPES, LIMITS } from '../constants'
import { validateLesson } from '../validation'

const toValues = (lesson) => ({
  title: lesson?.title ?? '',
  description: lesson?.description ?? '',
  contentType: lesson?.contentType ?? 'text',
  content: lesson?.content ?? '',
  imageUrl: lesson?.imageUrl ?? '',
  videoUrl: lesson?.videoUrl ?? '',
  estimatedDuration: lesson ? String(lesson.estimatedDuration) : '',
})

/** Which fields each content type shows. Text is optional (a caption) for image/video lessons. */
const SHOWS = {
  text: { content: true },
  image: { content: true, imageUrl: true },
  video: { content: true, videoUrl: true },
  mixed: { content: true, imageUrl: true, videoUrl: true },
}

export function LessonForm({ lesson, onSubmit, onCancel, submitLabel }) {
  const [values, setValues] = useState(() => toValues(lesson))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const shows = SHOWS[values.contentType] ?? SHOWS.text

  const field = (key) => ({
    name: key,
    value: values[key],
    error: errors[key],
    onChange: (e) => {
      setValues((current) => ({ ...current, [key]: e.target.value }))
      if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }))
    },
  })

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    const validationErrors = validateLesson(values)
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    // Fields hidden for this content type are cleared, so stale media isn't kept.
    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      contentType: values.contentType,
      content: shows.content ? values.content.trim() : '',
      imageUrl: shows.imageUrl ? values.imageUrl.trim() : '',
      videoUrl: shows.videoUrl ? values.videoUrl.trim() : '',
      estimatedDuration: Number(values.estimatedDuration),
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

  const textRequired = values.contentType === 'text' || values.contentType === 'mixed'

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && <Alert variant="error">{formError}</Alert>}
      <TextField label="Lesson title" maxLength={LIMITS.titleMax} {...field('title')} />
      <TextField label="Short description (optional)" maxLength={LIMITS.lessonDescriptionMax} {...field('description')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Content type" options={CONTENT_TYPES} {...field('contentType')} />
        <TextField label="Duration (minutes)" type="number" min={1} max={LIMITS.lessonDurationMax} inputMode="numeric" {...field('estimatedDuration')} />
      </div>
      {shows.imageUrl && (
        <TextField
          label={values.contentType === 'mixed' ? 'Image URL (image or video required)' : 'Image URL'}
          type="url"
          placeholder="https://"
          {...field('imageUrl')}
        />
      )}
      {shows.videoUrl && (
        <TextField
          label="Video URL"
          type="url"
          placeholder="https://www.youtube.com/watch?v=…"
          hint="YouTube, Vimeo, or an https:// .mp4, .webm or .ogg file."
          {...field('videoUrl')}
        />
      )}
      <TextArea
        label={textRequired ? 'Lesson text' : 'Caption or notes (optional)'}
        rows={textRequired ? 10 : 3}
        maxLength={LIMITS.lessonContentMax}
        hint="Plain text. Leave an empty line between paragraphs."
        {...field('content')}
      />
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
