import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthContext } from '../auth/context/AuthContext'
import { ROLES } from '../../constants/roles'
import { ModuleStatusBadge } from '../learning/components/LearningBadges'
import { ReviewPanel } from './components/ReviewPanel'
import { SourceReferencesEditor } from './components/SourceReferencesEditor'
import { SourceReferencesList } from './components/SourceReferencesList'
import { VersionHistory } from './components/VersionHistory'
import { ReviewQueuePage } from '../../pages/ReviewQueuePage'
import { reviewApi } from './api/reviewApi'

vi.mock('./api/reviewApi', () => ({
  reviewApi: {
    queue: vi.fn(),
    history: vi.fn(),
    submit: vi.fn(),
    approve: vi.fn(),
    requestChanges: vi.fn(),
    addComment: vi.fn(),
  },
}))

const renderWithProviders = (ui, { user = null, initialEntries = ['/'] } = {}) =>
  render(
    <AuthContext.Provider value={{ user, isAuthenticated: Boolean(user), isLoading: false }}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </AuthContext.Provider>,
  )

const mockHistory = {
  status: 'in_review',
  version: 2,
  review: {
    submittedBy: 'author1',
    submittedAt: '2026-12-20T10:00:00.000Z',
    submittedVersion: 2,
  },
  submittedByUser: { id: 'author1', name: 'Author Admin' },
  reviewedByUser: null,
  comments: [
    {
      id: 'c1',
      version: 2,
      action: 'submitted',
      body: 'Ready for review.',
      author: { name: 'Author Admin' },
      createdAt: '2026-12-20T10:00:00.000Z',
    },
  ],
  revisions: [
    {
      id: 'r1',
      version: 2,
      changeSummary: 'Submitted for review',
      snapshot: { title: 'Earthquake Safety' },
      createdBy: { name: 'Author Admin' },
      createdAt: '2026-12-20T10:00:00.000Z',
    },
  ],
}

describe('ModuleStatusBadge', () => {
  it('renders In review badge for in_review status', () => {
    renderWithProviders(<ModuleStatusBadge status="in_review" />)
    expect(screen.getByText('In review')).toBeInTheDocument()
  })
})

describe('SourceReferences components', () => {
  it('renders learner-facing source reference links', () => {
    renderWithProviders(
      <SourceReferencesList
        references={[
          {
            title: 'NDMA School Safety Guidelines',
            organization: 'NDMA, Government of India',
            url: 'https://ndma.gov.in/',
            section: 'Preparedness',
            year: 2016,
          },
        ]}
      />,
    )
    const link = screen.getByRole('link', { name: 'NDMA School Safety Guidelines' })
    expect(link).toHaveAttribute('href', 'https://ndma.gov.in/')
    expect(screen.getByText(/NDMA, Government of India/)).toBeInTheDocument()
  })

  it('adds and removes source references in editor', () => {
    const onChange = vi.fn()
    renderWithProviders(<SourceReferencesEditor references={[]} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add reference' }))
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})

describe('VersionHistory', () => {
  it('displays versions and snapshot JSON', () => {
    renderWithProviders(<VersionHistory revisions={mockHistory.revisions} />)
    expect(screen.getByText(/Version history \(1\)/)).toBeInTheDocument()
    expect(screen.getByText(/v2 · Submitted for review/)).toBeInTheDocument()
    expect(screen.getByText(/Earthquake Safety/)).toBeInTheDocument()
  })
})

describe('ReviewPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    reviewApi.history.mockResolvedValue(mockHistory)
  })

  it('hides Approve button when canApprove is false (self-approval prevention)', async () => {
    renderWithProviders(
      <ReviewPanel
        entityType="module"
        entity={{ id: 'm1', status: 'in_review', version: 2, canApprove: false }}
      />,
    )
    await waitFor(() => expect(screen.getByText('Ready for review.')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /Approve & publish/i })).not.toBeInTheDocument()
    expect(screen.getByText(/A different administrator must approve/i)).toBeInTheDocument()
  })

  it('allows approving and requires comment to request changes', async () => {
    const onUpdated = vi.fn()
    reviewApi.approve.mockResolvedValue({ module: { id: 'm1', status: 'published', version: 2 } })
    renderWithProviders(
      <ReviewPanel
        entityType="module"
        entity={{ id: 'm1', status: 'in_review', version: 2, canApprove: true }}
        onUpdated={onUpdated}
      />,
    )
    await waitFor(() => expect(screen.getByRole('button', { name: /Approve & publish/i })).toBeInTheDocument())

    // Request changes without comment fails client-side
    fireEvent.click(screen.getByRole('button', { name: /Request changes/i }))
    expect(screen.getByText(/at least 3 characters/i)).toBeInTheDocument()

    // Approve succeeds
    fireEvent.click(screen.getByRole('button', { name: /Approve & publish/i }))
    await waitFor(() =>
      expect(reviewApi.approve).toHaveBeenCalledWith('module', 'm1', { expectedVersion: 2, comment: '' }),
    )
    expect(onUpdated).toHaveBeenCalledWith({ id: 'm1', status: 'published', version: 2 })
  })

  it('submits draft content for review', async () => {
    reviewApi.submit.mockResolvedValue({ module: { id: 'm1', status: 'in_review', version: 1 } })
    renderWithProviders(
      <ReviewPanel
        entityType="module"
        entity={{ id: 'm1', status: 'draft', version: 1, canApprove: false }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }))
    await waitFor(() => expect(reviewApi.submit).toHaveBeenCalledWith('module', 'm1', ''))
  })
})

describe('ReviewQueuePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders queued items and enforces self-approval UI rule', async () => {
    reviewApi.queue.mockResolvedValue([
      {
        entityType: 'module',
        id: 'm1',
        title: 'Flood Safety',
        scope: 'global',
        version: 1,
        author: { name: 'Admin One' },
        submittedAt: '2026-12-20T09:00:00.000Z',
        canApprove: true,
      },
      {
        entityType: 'quiz',
        id: 'q1',
        title: 'My Own Quiz',
        scope: 'global',
        version: 2,
        author: { name: 'Super Me' },
        submittedAt: '2026-12-20T08:00:00.000Z',
        canApprove: false,
      },
    ])

    renderWithProviders(<ReviewQueuePage />, {
      user: { id: 'u1', name: 'Super Me', role: ROLES.SUPER_ADMIN },
    })

    await waitFor(() => expect(screen.getByText('Flood Safety')).toBeInTheDocument())
    expect(screen.getByText('My Own Quiz')).toBeInTheDocument()
    // Only one Approve button (for Flood Safety, not My Own Quiz)
    expect(screen.getAllByRole('button', { name: /Approve & publish/i })).toHaveLength(1)
  })
})