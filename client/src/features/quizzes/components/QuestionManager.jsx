import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { EmptyState } from '../../../components/ui/EmptyState'
import { Modal } from '../../../components/ui/Modal'
import { quizzesApi } from '../api/quizzesApi'
import { OPTION_LETTERS } from '../constants'
import { QuestionForm } from './QuestionForm'

const moveButton = 'rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30'

/**
 * Add, edit, delete and reorder questions. `onChanged(questions, quiz)` passes
 * back the new list and the quiz with recalculated totals.
 */
export function QuestionManager({ quiz, questions, isLocked, onChanged }) {
  const [dialog, setDialog] = useState(null) // { type: 'add' | 'edit' | 'delete', question? }
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [isReordering, setIsReordering] = useState(false)

  const done = (message, nextQuestions, nextQuiz) => {
    setNotice(message)
    setError('')
    setDialog(null)
    onChanged(nextQuestions, nextQuiz)
  }

  const add = async (payload) => {
    const { question, quiz: updated } = await quizzesApi.addQuestion(quiz.id, payload)
    done('Question added.', [...questions, question], updated)
  }
  const edit = async (payload) => {
    const { question, quiz: updated } = await quizzesApi.updateQuestion(quiz.id, dialog.question.id, payload)
    done('Question saved.', questions.map((q) => (q.id === question.id ? question : q)), updated)
  }
  const remove = async () => {
    const { quiz: updated } = await quizzesApi.deleteQuestion(quiz.id, dialog.question.id)
    done('Question deleted.', questions.filter((q) => q.id !== dialog.question.id).map((q, i) => ({ ...q, order: i + 1 })), updated)
  }
  const move = async (index, direction) => {
    const next = [...questions]
    const [moved] = next.splice(index, 1)
    next.splice(index + direction, 0, moved)
    setIsReordering(true)
    setError('')
    try {
      const saved = await quizzesApi.reorderQuestions(quiz.id, next.map((q) => q.id))
      setNotice('Question order saved.')
      onChanged(saved, quiz)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsReordering(false)
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm" aria-labelledby="questions-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="questions-heading" className="text-lg font-extrabold text-slate-900">
          Questions <span className="text-slate-400">({questions.length} · {quiz.totalMarks} marks)</span>
        </h2>
        {!isLocked && <Button onClick={() => setDialog({ type: 'add' })}>Add question</Button>}
      </div>
      <div className="mt-4 space-y-3">
        {isLocked && <Alert variant="info">Learners have attempted this quiz, so its questions are locked to keep results fair.</Alert>}
        {notice && <Alert variant="success">{notice}</Alert>}
        {error && <Alert variant="error">{error}</Alert>}
      </div>

      {questions.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="No questions yet" message="Add at least one question before publishing this quiz." />
        </div>
      ) : (
        <ol className="mt-4 space-y-3">
          {questions.map((question, index) => (
            <li key={question.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-start gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium whitespace-pre-line text-slate-900">{question.text}</p>
                  <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                    {question.options.map((option, i) => (
                      <li key={option.id} className={option.id === question.correctOptionId ? 'font-semibold text-emerald-700' : 'text-slate-600'}>
                        {OPTION_LETTERS[i]}. {option.text}
                        {option.id === question.correctOptionId && <span className="sr-only"> (correct answer)</span>}
                        {option.id === question.correctOptionId && <span aria-hidden="true"> ✓</span>}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-slate-500">{question.marks} {question.marks === 1 ? 'mark' : 'marks'}</p>
                </div>
                {!isLocked && (
                  <div className="flex items-center gap-1">
                    <button type="button" className={moveButton} onClick={() => move(index, -1)} disabled={index === 0 || isReordering} aria-label={`Move question ${index + 1} up`}>↑</button>
                    <button type="button" className={moveButton} onClick={() => move(index, 1)} disabled={index === questions.length - 1 || isReordering} aria-label={`Move question ${index + 1} down`}>↓</button>
                    <button type="button" onClick={() => setDialog({ type: 'edit', question })} className="ml-2 text-sm font-semibold text-brand-600 hover:text-brand-700" aria-label={`Edit question ${index + 1}`}>Edit</button>
                    <button type="button" onClick={() => setDialog({ type: 'delete', question })} className="ml-2 text-sm font-semibold text-red-600 hover:text-red-700" aria-label={`Delete question ${index + 1}`}>Delete</button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      {dialog?.type === 'add' && (
        <Modal title="Add question" onClose={() => setDialog(null)} size="lg">
          <QuestionForm onSubmit={add} onCancel={() => setDialog(null)} submitLabel="Add question" />
        </Modal>
      )}
      {dialog?.type === 'edit' && (
        <Modal title="Edit question" onClose={() => setDialog(null)} size="lg">
          <QuestionForm question={dialog.question} onSubmit={edit} onCancel={() => setDialog(null)} submitLabel="Save question" />
        </Modal>
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title="Delete this question?"
          message={quiz.status === 'published' && questions.length === 1 ? 'This is the only question of a published quiz. Move the quiz back to draft first.' : "This can't be undone."}
          confirmLabel="Delete question"
          onConfirm={remove}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  )
}
