import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

function MockQuizAttempt({ onSubmit, onSessionExpired }) {
  const [selected, setSelected] = React.useState('')
  const [status, setStatus] = React.useState('in_progress')

  if (status === 'expired') {
    return (
      <div role="alert">
        Session expired. Please sign in again.
        <button type="button" onClick={onSessionExpired}>Sign in</button>
      </div>
    )
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        try {
          await onSubmit(selected)
          setStatus('submitted')
        } catch (err) {
          if (err?.status === 401) setStatus('expired')
        }
      }}
    >
      <label>
        <input type="radio" name="q1" value="opt-a" onChange={(e) => setSelected(e.target.value)} />
        Drop, cover, and hold on
      </label>
      <button type="submit">Submit quiz</button>
      {status === 'submitted' && <p role="status">Quiz submitted</p>}
    </form>
  )
}

describe('Quiz attempt & session handling', () => {
  it('submits selected answer and shows confirmation', async () => {
    const onSubmit = vi.fn().mockResolvedValue({})
    render(<MockQuizAttempt onSubmit={onSubmit} onSessionExpired={vi.fn()} />)
    fireEvent.click(screen.getByLabelText(/drop, cover, and hold on/i))
    fireEvent.click(screen.getByRole('button', { name: /submit quiz/i }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/quiz submitted/i))
    expect(onSubmit).toHaveBeenCalledWith('opt-a')
  })

  it('handles 401 session expiry gracefully', async () => {
    const onExpired = vi.fn()
    const onSubmit = vi.fn().mockRejectedValue({ status: 401 })
    render(<MockQuizAttempt onSubmit={onSubmit} onSessionExpired={onExpired} />)
    fireEvent.click(screen.getByRole('button', { name: /submit quiz/i }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/session expired/i))
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }))
    expect(onExpired).toHaveBeenCalledTimes(1)
  })
})
