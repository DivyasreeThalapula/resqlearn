import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/context/AuthContext'
import { RegisterForm } from '../auth/components/RegisterForm'
import { PrivacyNoticePage } from '../../pages/PrivacyNoticePage'
import { DeletePersonalDataDialog } from './components/DeletePersonalDataDialog'
import { SiteFooter } from './components/SiteFooter'
import { PRIVACY_NOTICE_VERSION } from './privacyNotice'

const inRouter = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>)

describe('privacy notice', () => {
  it('is linked from the footer of every page', () => {
    inRouter(<SiteFooter />)
    expect(screen.getByRole('link', { name: 'Privacy notice' })).toHaveAttribute('href', '/privacy')
  })

  it('shows its version and says plainly that it is a draft awaiting review', () => {
    inRouter(<PrivacyNoticePage />)
    expect(screen.getByRole('heading', { name: 'Privacy notice', level: 1 })).toBeInTheDocument()
    expect(screen.getByText(new RegExp(`Version ${PRIVACY_NOTICE_VERSION}`))).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent(/not yet been reviewed by a privacy adviser/)
  })
})

describe('sign-up', () => {
  const renderForm = (register) =>
    render(
      <AuthContext.Provider value={{ register }}>
        <MemoryRouter>
          <RegisterForm />
        </MemoryRouter>
      </AuthContext.Provider>,
    )

  const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
  const fillAccount = () => {
    type('Full name', 'Asha Rao')
    type('Email', 'asha@example.com')
    type('Password', 'safePass123')
    type('Confirm password', 'safePass123')
  }

  it('links to the privacy notice and requires accepting it and confirming age', async () => {
    const register = vi.fn()
    renderForm(register)
    expect(screen.getByRole('link', { name: 'privacy notice' })).toHaveAttribute('href', '/privacy')

    fillAccount()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(register).not.toHaveBeenCalled()
    expect(screen.getByText(/You must accept the privacy notice/)).toBeInTheDocument()
    expect(screen.getByText(/You must be 18 or older/)).toBeInTheDocument()
  })

  it('sends the accepted notice version and the age confirmation', async () => {
    const register = vi.fn().mockResolvedValue({})
    renderForm(register)
    fillAccount()
    fireEvent.click(screen.getByLabelText(/I am 18 or older/))
    fireEvent.click(screen.getByLabelText(/I have read and accept/))
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(register).toHaveBeenCalledTimes(1))
    expect(register).toHaveBeenCalledWith({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'safePass123',
      acceptPrivacyNotice: true,
      privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
      confirmAdult: true,
    })
  })
})

describe('deleting personal data', () => {
  it('only allows it once the person’s email is typed exactly', async () => {
    const onConfirm = vi.fn().mockResolvedValue()
    render(<DeletePersonalDataDialog member={{ name: 'Ravi', email: 'ravi@example.com' }} onConfirm={onConfirm} onClose={() => {}} />)
    const button = screen.getByRole('button', { name: 'Delete personal data' })
    expect(button).toBeDisabled()
    const field = screen.getByLabelText(/Type ravi@example.com to confirm/)
    fireEvent.change(field, { target: { value: 'ravi@example.co' } })
    expect(button).toBeDisabled()
    fireEvent.change(field, { target: { value: ' RAVI@example.com ' } })
    expect(button).toBeEnabled()
    fireEvent.click(button)
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('RAVI@example.com'))
  })
})
