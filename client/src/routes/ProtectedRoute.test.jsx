import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ROLES } from '../constants/roles'
import { AuthContext } from '../features/auth/context/AuthContext'
import { PRIVACY_NOTICE_VERSION } from '../features/privacy/privacyNotice'
import { ProtectedRoute } from './ProtectedRoute'

const renderAt = (path, user) =>
  render(
    <AuthContext.Provider value={{ status: 'authenticated', user, retrySession: () => {}, logout: async () => {} }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<ProtectedRoute roles={[ROLES.SUPER_ADMIN]} />}>
            <Route path="/institutions/new" element={<p>Create institution form</p>} />
          </Route>
          <Route path="/dashboard" element={<p>Dashboard</p>} />
          <Route path="/change-password" element={<p>Choose a new password</p>} />
          <Route path="/privacy/accept" element={<p>Read the privacy notice</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )

// Users from the API carry their privacy status; by default the current notice is accepted.
const accepted = { noticeVersion: PRIVACY_NOTICE_VERSION, waitingForGuardianConsent: false }
const user = (role, extra = {}) => ({ id: '1', name: 'Asha Rao', role, mustChangePassword: false, privacy: accepted, ...extra })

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

describe('privacy checks before any page', () => {
  it('asks for the current privacy notice to be accepted first', () => {
    renderAt('/institutions/new', user(ROLES.SUPER_ADMIN, { privacy: { ...accepted, noticeVersion: null } }))
    expect(screen.getByText('Read the privacy notice')).toBeInTheDocument()
    expect(screen.queryByText('Create institution form')).not.toBeInTheDocument()
  })

  it('asks again when the notice version has changed', () => {
    renderAt('/institutions/new', user(ROLES.SUPER_ADMIN, { privacy: { ...accepted, noticeVersion: 'older-version' } }))
    expect(screen.getByText('Read the privacy notice')).toBeInTheDocument()
  })

  it('still sends an admin-set password to the change-password screen first', () => {
    renderAt('/institutions/new', user(ROLES.SUPER_ADMIN, { mustChangePassword: true, privacy: { ...accepted, noticeVersion: null } }))
    expect(screen.getByText('Choose a new password')).toBeInTheDocument()
  })

  it('tells a student waiting for guardian consent what is happening, and shows nothing else', () => {
    renderAt('/institutions/new', user(ROLES.STUDENT, { privacy: { ...accepted, waitingForGuardianConsent: true } }))
    expect(screen.getByRole('heading', { name: 'Waiting for consent' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
    expect(screen.queryByText('Create institution form')).not.toBeInTheDocument()
  })
})
