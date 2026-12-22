import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { TextField } from '../../../components/ui/TextField'
import { LessonContent } from './LessonContent'

export function LessonEditorPreview({ lesson, onImageChange }) {
  const [previewMode, setPreviewMode] = useState(false)
  const imageError =
    lesson?.imageUrl && !lesson?.imageAlt?.trim() ? 'Alt text is required before saving an image.' : ''

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-700">Lesson Content</span>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setPreviewMode((v) => !v)}
        >
          {previewMode ? 'Back to editor' : 'Show preview'}
        </Button>
      </div>

      {!previewMode ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Image URL (PNG, JPEG, WebP)"
            value={lesson?.imageUrl ?? ''}
            onChange={(e) => onImageChange?.({ imageUrl: e.target.value, imageAlt: lesson?.imageAlt ?? '' })}
          />
          <TextField
            label="Image alt text (required)"
            required={Boolean(lesson?.imageUrl)}
            error={imageError}
            value={lesson?.imageAlt ?? ''}
            onChange={(e) => onImageChange?.({ imageUrl: lesson?.imageUrl ?? '', imageAlt: e.target.value })}
          />
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <LessonContent lesson={lesson} />
        </div>
      )}
    </div>
  )
}
