import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/context/AuthContext'
import { LoginForm } from '../auth/components/LoginForm'
import { ForgotPasswordPage } from '../../pages/ForgotPasswordPage'
import { ResetPasswordPage } from '../../pages/ResetPasswordPage'
import { ProtectedRoute } from '../../routes/ProtectedRoute'
import { PRIVACY_NOTICE_VERSION } from '../privacy/privacyNotice'
import { EmailVerificationBanner } from './EmailVerificationBanner'
import { takeTokenFromLocation } from './linkToken'

const api = vi.hoisted(() => ({
  capabilities: vi.fn(),
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
  resendVerification: vi.fn(),
}))
vi.mock('../auth/api/authApi', () => ({ authApi: api }))

beforeEach(() => {
  vi.clearAllMocks()
  api.capabilities.mockResolvedValue({ email: true })
})

const withAuth = (value, ui, path = '/') =>
  render(
    <AuthContext.Provider value={{ status: 'unauthenticated', logout: async () => {}, ...value }}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </AuthContext.Provider>,
  )

describe('logging in with two-step verification', () => {
  const fillAndSubmit = () => {
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'asha@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'safePass123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))
  }

  it('asks for the code after a correct password, then sends it', async () => {
    const login = vi.fn().mockResolvedValue({ mfaRequired: true })
    const verifyMfa = vi.fn().mockResolvedValue({ user: {} })
    withAuth({ login, verifyMfa }, <LoginForm />)
    fillAndSubmit()

    const code = await screen.findByLabelText('Authentication code')
    fireEvent.change(code, { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }))
    await waitFor(() => expect(verifyMfa).toHaveBeenCalledWith({ code: '123456' }))
  })

  it('can use a recovery code instead', async () => {
    const login = vi.fn().mockResolvedValue({ mfaRequired: true })
    const verifyMfa = vi.fn().mockResolvedValue({ user: {}, recoveryCodesRemaining: 9 })
    withAuth({ login, verifyMfa }, <LoginForm />)
    fillAndSubmit()
    fireEvent.click(await screen.findByRole('button', { name: 'Use a recovery code instead' }))
    fireEvent.change(screen.getByLabelText('Recovery code'), { target: { value: 'ABCDE-FGHJK' } })
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }))
    await waitFor(() => expect(verifyMfa).toHaveBeenCalledWith({ recoveryCode: 'ABCDE-FGHJK' }))
  })

  it('offers "Forgot your password?" only when the server can send email', async () => {
    withAuth({ login: vi.fn() }, <LoginForm />)
    expect(await screen.findByRole('link', { name: 'Forgot your password?' })).toHaveAttribute('href', '/forgot-password')
  })

  it('says to ask an administrator when email is not available (D8)', async () => {
    api.capabilities.mockResolvedValue({ email: false })
    withAuth({ login: vi.fn() }, <LoginForm />)
    expect(await screen.findByText(/Ask your school's administrator/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Forgot your password?' })).not.toBeInTheDocument()
  })
})

describe('forgot password', () => {
  it('shows only the generic answer, whatever the server knows', async () => {
    api.forgotPassword.mockResolvedValue({ success: true })
    withAuth({}, <ForgotPasswordPage />)
    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'anyone@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByText(/If an account uses that email address/)).toBeInTheDocument()
    expect(api.forgotPassword).toHaveBeenCalledWith('anyone@example.com')
  })
})

describe('reset link', () => {
  it('takes the token from the fragment and removes it from the address bar', () => {
    const replaceState = vi.fn()
    const token = takeTokenFromLocation({ hash: '#token=abc_DEF-123', pathname: '/reset-password', search: '' }, { replaceState })
    expect(token).toBe('abc_DEF-123')
    expect(replaceState).toHaveBeenCalledWith(null, '', '/reset-password')
    expect(takeTokenFromLocation({ hash: '', pathname: '/x', search: '' }, { replaceState })).toBeNull()
  })

  it('says the link is incomplete without a token, and sends nothing', () => {
    window.history.replaceState(null, '', '/reset-password')
    withAuth({}, <ResetPasswordPage />)
    expect(screen.getByRole('alert')).toHaveTextContent(/This link is incomplete/)
    expect(api.resetPassword).not.toHaveBeenCalled()
  })

  it('sends the token with the new password, then signs in again', async () => {
    window.history.replaceState(null, '', `/reset-password#token=${'A'.repeat(43)}`)
    api.resetPassword.mockResolvedValue({ success: true })
    withAuth(
      {},
      <Routes>
        <Route path="/" element={<ResetPasswordPage />} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>,
    )
    expect(window.location.hash).toBe('')
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'brandNew123' } })
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'brandNew123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }))
    expect(await screen.findByText('Login page')).toBeInTheDocument()
    expect(api.resetPassword).toHaveBeenCalledWith('A'.repeat(43), 'brandNew123')
  })
})

describe('two-step setup for super admins', () => {
  it('sends a super admin without it to the setup page first', () => {
    const user = {
      id: '1',
      role: 'super_admin',
      mustChangePassword: false,
      privacy: { noticeVersion: PRIVACY_NOTICE_VERSION },
      security: { mfaSetupRequired: true },
    }
    render(
      <AuthContext.Provider value={{ status: 'authenticated', user, retrySession: () => {} }}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<p>Dashboard</p>} />
            </Route>
            <Route path="/mfa/setup" element={<p>Set up two-step verification</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )
    expect(screen.getByText('Set up two-step verification')).toBeInTheDocument()
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument()
  })
})

describe('catalogue language filter', () => {
  it('offers every available language plus "All languages", and reports the choice', async () => {
    const { ModuleFilters } = await import('../learning/components/ModuleFilters')
    const onChange = vi.fn()
    render(<ModuleFilters filters={{ search: '', category: '', difficulty: '', language: '' }} onChange={onChange} />)
    const select = screen.getByLabelText('Language')
    expect([...select.options].map((o) => o.textContent)).toEqual(['All languages', 'English'])
    fireEvent.change(select, { target: { value: 'en' } })
    expect(onChange).toHaveBeenCalledWith('language', 'en')
  })
})

describe('email verification banner', () => {
  const pendingUser = { id: 'u1', security: { emailVerificationPending: true } }

  it('offers to resend the link when email can be sent', async () => {
    api.resendVerification.mockResolvedValue({})
    withAuth({ status: 'authenticated', user: pendingUser }, <EmailVerificationBanner />)
    fireEvent.click(await screen.findByRole('button', { name: 'Send a new link' }))
    await waitFor(() => expect(api.resendVerification).toHaveBeenCalledTimes(1))
  })

  it('stays hidden while email is unavailable (no provider yet, D8)', async () => {
    api.capabilities.mockResolvedValue({ email: false })
    const { container } = withAuth({ status: 'authenticated', user: pendingUser }, <EmailVerificationBanner />)
    await waitFor(() => expect(api.capabilities).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('does not even ask the server for verified accounts', () => {
    const { container } = withAuth({ status: 'authenticated', user: { id: 'u2', security: {} } }, <EmailVerificationBanner />)
    expect(container).toBeEmptyDOMElement()
    expect(api.capabilities).not.toHaveBeenCalled()
  })
})
