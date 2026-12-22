import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import axe from 'axe-core'
import { MobileNavDrawer } from '../components/layout/MobileNavDrawer'
import { ResponsiveTable } from '../components/ui/ResponsiveTable'
import { QuizTimer } from '../features/quizzes/components/QuizTimer'

describe('Issue #11 accessibility and responsive checks', () => {
  it('MobileNavDrawer traps Escape and restores focus', () => {
    const trigger = document.createElement('button')
    trigger.textContent = 'Menu'
    document.body.appendChild(trigger)
    trigger.focus()

    const onClose = vi.fn()
    const ref = { current: trigger }

    render(
      <MemoryRouter>
        <MobileNavDrawer open items={[{ to: '/dashboard', label: 'Home' }]} onClose={onClose} returnFocusTo={ref} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('dialog', { name: /navigation menu/i })).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(trigger)
    trigger.remove()
  })

  it('QuizTimer announces milestones and extra time without axe violations', async () => {
    const now = Date.now()
    const expiresAt = new Date(now + 45_000).toISOString()
    const { container, rerender } = render(
      <QuizTimer expiresAt={expiresAt} serverNow={new Date(now).toISOString()} onExpire={vi.fn()} />,
    )

    expect(screen.getByRole('status')).toHaveTextContent(/remaining/i)
    const results = await axe.run(container)
    expect(results.violations).toHaveLength(0)

    const extended = new Date(now + 5 * 60_000).toISOString()
    rerender(<QuizTimer expiresAt={extended} serverNow={new Date(now).toISOString()} onExpire={vi.fn()} />)
    expect(screen.getByRole('status')).toHaveTextContent(/extra time granted/i)
  })

  it.each([360, 375, 390, 1024])('ResponsiveTable has no axe violations at %ipx', async (width) => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width })
    const { container } = render(
      <ResponsiveTable
        columns={[
          { key: 'name', label: 'Class', render: (r) => r.name },
          { key: 'students', label: 'Students', render: (r) => r.students },
        ]}
        rows={[{ id: '1', name: 'CS-101', students: 32 }]}
        rowKey={(r) => r.id}
      />,
    )
    const results = await axe.run(container)
    expect(results.violations).toHaveLength(0)
  })
})
