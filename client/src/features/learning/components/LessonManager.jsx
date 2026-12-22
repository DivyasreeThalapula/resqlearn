import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { EmptyState } from '../../../components/ui/EmptyState'
import { Modal } from '../../../components/ui/Modal'
import { learningApi } from '../api/learningApi'
import { CONTENT_TYPES, formatMinutes, labelOf } from '../constants'
import { LessonForm } from './LessonForm'

const moveButton =
  'rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30'

/** Add, edit, delete and reorder a module's lessons. `onChanged` lets the page refresh counts. */
export function LessonManager({ moduleId, lessons, isPublished, onLessonsChanged }) {
  const [dialog, setDialog] = useState(null) // { type: 'add' | 'edit' | 'delete', lesson? }
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [isReordering, setIsReordering] = useState(false)

  const done = (message, nextLessons) => {
    setNotice(message)
    setError('')
    setDialog(null)
    onLessonsChanged(nextLessons)
  }

  const add = async (payload) => {
    const lesson = await learningApi.addLesson(moduleId, payload)
    done(`"${lesson.title}" was added.`, [...lessons, lesson])
  }

  const edit = async (payload) => {
    const updated = await learningApi.updateLesson(moduleId, dialog.lesson.id, payload)
    done(`"${updated.title}" was saved.`, lessons.map((l) => (l.id === updated.id ? updated : l)))
  }

  const remove = async () => {
    await learningApi.deleteLesson(moduleId, dialog.lesson.id)
    const remaining = lessons.filter((l) => l.id !== dialog.lesson.id).map((l, i) => ({ ...l, order: i + 1 }))
    done(`"${dialog.lesson.title}" was deleted.`, remaining)
  }

  const move = async (index, direction) => {
    const next = [...lessons]
    const [moved] = next.splice(index, 1)
    next.splice(index + direction, 0, moved)
    setIsReordering(true)
    setError('')
    try {
      const saved = await learningApi.reorderLessons(moduleId, next.map((l) => l.id))
      setNotice('Lesson order saved.')
      onLessonsChanged(saved)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsReordering(false)
    }
  }

  // Editing needs the full lesson (lists only carry summaries).
  const openEdit = async (summary) => {
    setError('')
    try {
      setDialog({ type: 'edit', lesson: await learningApi.lesson(moduleId, summary.id) })
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm" aria-labelledby="lessons-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="lessons-heading" className="text-lg font-extrabold text-slate-900">
          Lessons <span className="text-slate-400">({lessons.length})</span>
        </h2>
        <Button onClick={() => setDialog({ type: 'add' })}>Add lesson</Button>
      </div>

      <div className="mt-4 space-y-3">
        {notice && <Alert variant="success">{notice}</Alert>}
        {error && <Alert variant="error">{error}</Alert>}
      </div>

      {lessons.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="No lessons yet" message="Add at least one lesson before publishing this module." />
        </div>
      ) : (
        <ol className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {lessons.map((lesson, index) => (
            <li key={lesson.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-slate-900">{lesson.title}</p>
                <p className="text-xs text-slate-500">
                  {labelOf(CONTENT_TYPES, lesson.contentType)} · {formatMinutes(lesson.estimatedDuration)}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" className={moveButton} onClick={() => move(index, -1)} disabled={index === 0 || isReordering} aria-label={`Move ${lesson.title} up`}>
                  ↑
                </button>
                <button
                  type="button"
                  className={moveButton}
                  onClick={() => move(index, 1)}
                  disabled={index === lessons.length - 1 || isReordering}
                  aria-label={`Move ${lesson.title} down`}
                >
                  ↓
                </button>
                <button type="button" onClick={() => openEdit(lesson)} className="ml-2 text-sm font-semibold text-brand-600 hover:text-brand-700" aria-label={`Edit ${lesson.title}`}>
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDialog({ type: 'delete', lesson })}
                  className="ml-2 text-sm font-semibold text-red-600 hover:text-red-700"
                  aria-label={`Delete ${lesson.title}`}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {dialog?.type === 'add' && (
        <Modal title="Add lesson" onClose={() => setDialog(null)} size="lg">
          <LessonForm onSubmit={add} onCancel={() => setDialog(null)} submitLabel="Add lesson" />
        </Modal>
      )}
      {dialog?.type === 'edit' && (
        <Modal title={`Edit "${dialog.lesson.title}"`} onClose={() => setDialog(null)} size="lg">
          <LessonForm lesson={dialog.lesson} onSubmit={edit} onCancel={() => setDialog(null)} submitLabel="Save lesson" />
        </Modal>
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title={`Delete "${dialog.lesson.title}"?`}
          message={
            isPublished && lessons.length === 1
              ? 'This is the only lesson of a published module. Move the module back to draft first.'
              : "The lesson is removed for everyone, and learners' progress is recalculated. This can't be undone."
          }
          confirmLabel="Delete lesson"
          onConfirm={remove}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  )
}
