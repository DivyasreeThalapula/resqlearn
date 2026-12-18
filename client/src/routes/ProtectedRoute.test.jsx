import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ROLES } from '../constants/roles'
import { AuthContext } from '../features/auth/context/AuthContext'
import { ProtectedRoute } from './ProtectedRoute'

const renderAt = (path, user) =>
  render(
    <AuthContext.Provider value={{ status: 'authenticated', user, retrySession: () => {} }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<ProtectedRoute roles={[ROLES.SUPER_ADMIN]} />}>
            <Route path="/institutions/new" element={<p>Create institution form</p>} />
          </Route>
          <Route path="/dashboard" element={<p>Dashboard</p>} />
          <Route path="/change-password" element={<p>Choose a new password</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )

const user = (role, extra = {}) => ({ id: '1', name: 'Asha Rao', role, mustChangePassword: false, ...extra })

describe('pages restricted by role', () => {
  it('tells a user without the right role why they cannot see the page', () => {
    renderAt('/institutions/new', user(ROLES.STUDENT))
    expect(screen.getByRole('heading', { name: "You don't have access to this page" })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to home' })).toHaveAttribute('href', '/dashboard')
    expect(screen.queryByText('Create institution form')).not.toBeInTheDocument()
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument()
  })

  it('shows the page to a user with the right role', () => {
    renderAt('/institutions/new', user(ROLES.SUPER_ADMIN))
    expect(screen.getByText('Create institution form')).toBeInTheDocument()
  })

  it('sends a user who must change their password to that screen first', () => {
    renderAt('/institutions/new', user(ROLES.SUPER_ADMIN, { mustChangePassword: true }))
    expect(screen.getByText('Choose a new password')).toBeInTheDocument()
  })
})
