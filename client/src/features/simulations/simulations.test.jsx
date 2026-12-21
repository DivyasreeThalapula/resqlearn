import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ROLES } from '../../constants/roles'
import { AppLayout } from '../../layouts/AppLayout'
import { ModuleSimulations } from './components/ModuleSimulations'
import { simulationsApi } from './api/simulationsApi'
import { AuthContext } from '../auth/context/AuthContext'
import { PRIVACY_NOTICE_VERSION } from '../privacy/privacyNotice'
import { SimulationDetailPage } from '../../pages/SimulationDetailPage'
import { SimulationHistoryPage } from '../../pages/SimulationHistoryPage'
import { SimulationRunPage } from '../../pages/SimulationRunPage'
import { SimulationsPage } from '../../pages/SimulationsPage'
import { ProtectedRoute } from '../../routes/ProtectedRoute'
import { ApiRequestError } from '../../services/apiClient'

vi.mock('./api/simulationsApi', () => ({
  simulationsApi: {
    list: vi.fn(),
    get: vi.fn(),
    start: vi.fn(),
    myRunsForSimulation: vi.fn(),
    myRuns: vi.fn(),
    run: vi.fn(),
    choose: vi.fn(),
  },
}))

const accepted = { noticeVersion: PRIVACY_NOTICE_VERSION, waitingForGuardianConsent: false }
const makeUser = (role = ROLES.STUDENT, extra = {}) => ({
  id: 'u1',
  name: 'Asha Rao',
  role,
  institution: 'inst1',
  mustChangePassword: false,
  privacy: accepted,
  ...extra,
})

const renderWithAuth = (ui, { route = '/', user = makeUser() } = {}) =>
  render(
    <AuthContext.Provider value={{ status: 'authenticated', user, retrySession: () => {}, logout: async () => {} }}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </AuthContext.Provider>,
  )

afterEach(() => {
  vi.clearAllMocks()
})

describe('SimulationsPage', () => {
  it('renders published simulations with run quota', async () => {
    simulationsApi.list.mockResolvedValue({
      simulations: [
        {
          id: 'sim1',
          title: 'Earthquake Drill',
          description: 'Practice drop, cover and hold on.',
          moduleTitle: 'Seismic Safety',
          scope: 'global',
          sceneCount: 4,
          maxRuns: 3,
          myRuns: { used: 1, remaining: 2, inProgressRunId: null },
        },
      ],
      pagination: { page: 1, totalPages: 1, total: 1, limit: 12 },
    })

    renderWithAuth(<SimulationsPage />, { route: '/simulations' })
    expect(await screen.findByText('Earthquake Drill')).toBeInTheDocument()
    expect(screen.getByText('2 of 3 runs left')).toBeInTheDocument()
  })

  it('shows empty state when no simulations match', async () => {
    simulationsApi.list.mockResolvedValue({
      simulations: [],
      pagination: { page: 1, totalPages: 1, total: 0, limit: 12 },
    })

    renderWithAuth(<SimulationsPage />, { route: '/simulations' })
    expect(await screen.findByText('No simulations yet')).toBeInTheDocument()
  })
})

describe('SimulationDetailPage', () => {
  it('shows run quota, previous runs, and starts a new run', async () => {
    simulationsApi.get.mockResolvedValue({
      id: 'sim1',
      title: 'Fire Evacuation',
      description: 'Find the safest exit.',
      learningModule: 'mod1',
      moduleTitle: 'Fire Safety',
      scope: 'global',
      status: 'published',
      sceneCount: 3,
      maxRuns: 3,
      myRuns: { used: 1, remaining: 2, inProgressRunId: null },
    })
    simulationsApi.myRunsForSimulation.mockResolvedValue([
      {
        id: 'run0',
        runNumber: 1,
        status: 'completed',
        outcome: 'safe',
        pointsEarned: 20,
        maxPoints: 20,
        stepCount: 2,
        completedAt: '2026-12-20T10:00:00.000Z',
      },
    ])
    simulationsApi.start.mockResolvedValue({ id: 'run2' })

    renderWithAuth(
      <Routes>
        <Route path="/simulations/:simulationId" element={<SimulationDetailPage />} />
        <Route path="/simulation-runs/:runId" element={<p>Active run screen</p>} />
      </Routes>,
      { route: '/simulations/sim1' },
    )

    expect(await screen.findByRole('heading', { name: 'Fire Evacuation' })).toBeInTheDocument()
    expect(screen.getByText('2 of 3')).toBeInTheDocument()
    expect(screen.getByText('Safe outcome')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Start new run' }))
    await waitFor(() => expect(simulationsApi.start).toHaveBeenCalledWith('sim1'))
    expect(await screen.findByText('Active run screen')).toBeInTheDocument()
  })

  it('shows Continue run link when an in-progress run exists', async () => {
    simulationsApi.get.mockResolvedValue({
      id: 'sim1',
      title: 'Fire Evacuation',
      learningModule: 'mod1',
      scope: 'global',
      status: 'published',
      sceneCount: 3,
      maxRuns: 3,
      myRuns: { used: 1, remaining: 2, inProgressRunId: 'run-active' },
    })
    simulationsApi.myRunsForSimulation.mockResolvedValue([])

    renderWithAuth(
      <Routes>
        <Route path="/simulations/:simulationId" element={<SimulationDetailPage />} />
      </Routes>,
      { route: '/simulations/sim1' },
    )

    const resumeLink = await screen.findByRole('link', { name: 'Continue run' })
    expect(resumeLink).toHaveAttribute('href', '/simulation-runs/run-active')
  })

  it('shows exhausted message when remaining runs is 0', async () => {
    simulationsApi.get.mockResolvedValue({
      id: 'sim1',
      title: 'Fire Evacuation',
      learningModule: 'mod1',
      scope: 'global',
      status: 'published',
      sceneCount: 3,
      maxRuns: 2,
      myRuns: { used: 2, remaining: 0, inProgressRunId: null },
    })
    simulationsApi.myRunsForSimulation.mockResolvedValue([])

    renderWithAuth(
      <Routes>
        <Route path="/simulations/:simulationId" element={<SimulationDetailPage />} />
      </Routes>,
      { route: '/simulations/sim1' },
    )

    expect(await screen.findByText('You have used all 2 runs for this simulation.')).toBeInTheDocument()
  })
})

describe('SimulationRunPage', () => {
  it('plays one scene at a time, submits choiceId and revision, shows feedback, and renders debrief on completion', async () => {
    simulationsApi.get.mockResolvedValue({ id: 'sim1', title: 'Flood Response' })
    simulationsApi.run.mockResolvedValue({
      id: 'run1',
      simulation: 'sim1',
      runNumber: 1,
      status: 'in_progress',
      revision: 0,
      currentScene: {
        title: 'Water rising',
        text: 'Floodwater is entering the ground floor.',
        choices: [
          { id: 'c1', text: 'Move to higher ground' },
          { id: 'c2', text: 'Walk through deep water' },
        ],
      },
      steps: [],
    })

    simulationsApi.choose
      .mockResolvedValueOnce({
        id: 'run1',
        simulation: 'sim1',
        runNumber: 1,
        status: 'in_progress',
        revision: 1,
        currentScene: {
          title: 'On the roof',
          text: 'You reached higher ground safely.',
          choices: [{ id: 'c3', text: 'Signal for help' }],
        },
        steps: [
          {
            number: 1,
            sceneTitle: 'Water rising',
            choiceId: 'c1',
            choiceText: 'Move to higher ground',
            feedback: 'Moving upward keeps you out of fast-moving water.',
          },
        ],
      })
      .mockResolvedValueOnce({
        id: 'run1',
        simulation: 'sim1',
        runNumber: 1,
        status: 'completed',
        revision: 2,
        outcome: 'safe',
        pointsEarned: 20,
        maxPoints: 20,
        completedAt: '2026-12-21T08:00:00.000Z',
        ending: {
          title: 'Rescued safely',
          text: 'Emergency responders spotted your signal.',
          outcome: 'safe',
          debrief: 'Never walk or drive through floodwaters.',
        },
        steps: [
          {
            number: 1,
            sceneTitle: 'Water rising',
            sceneText: 'Floodwater is entering the ground floor.',
            choiceId: 'c1',
            choiceText: 'Move to higher ground',
            feedback: 'Moving upward keeps you out of fast-moving water.',
            safetyRating: 'safe',
            points: 10,
          },
          {
            number: 2,
            sceneTitle: 'On the roof',
            sceneText: 'You reached higher ground safely.',
            choiceId: 'c3',
            choiceText: 'Signal for help',
            feedback: 'Visible signals help responders locate you.',
            safetyRating: 'safe',
            points: 10,
          },
        ],
      })

    renderWithAuth(
      <Routes>
        <Route path="/simulation-runs/:runId" element={<SimulationRunPage />} />
      </Routes>,
      { route: '/simulation-runs/run1' },
    )

    expect(await screen.findByRole('heading', { name: 'Water rising' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Move to higher ground/i }))

    await waitFor(() => expect(simulationsApi.choose).toHaveBeenCalledWith('run1', 'c1', 0))
    expect(await screen.findByRole('heading', { name: 'On the roof' })).toBeInTheDocument()
    expect(screen.getByText('Moving upward keeps you out of fast-moving water.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Signal for help/i }))
    await waitFor(() => expect(simulationsApi.choose).toHaveBeenCalledWith('run1', 'c3', 1))

    expect(await screen.findByRole('heading', { name: 'Rescued safely' })).toBeInTheDocument()
    expect(screen.getByText('Safe outcome')).toBeInTheDocument()
    expect(screen.getByText('Never walk or drive through floodwaters.')).toBeInTheDocument()
    expect(screen.getByText('Your decision path (2 steps)')).toBeInTheDocument()
  })

  it('reloads the run safely when choose returns 409 stale revision', async () => {
    simulationsApi.get.mockResolvedValue({ id: 'sim1', title: 'Flood Response' })
    simulationsApi.run
      .mockResolvedValueOnce({
        id: 'run1',
        simulation: 'sim1',
        runNumber: 1,
        status: 'in_progress',
        revision: 0,
        currentScene: {
          title: 'Scene A',
          text: 'Initial scene.',
          choices: [{ id: 'c1', text: 'Option 1' }],
        },
        steps: [],
      })
      .mockResolvedValueOnce({
        id: 'run1',
        simulation: 'sim1',
        runNumber: 1,
        status: 'in_progress',
        revision: 1,
        currentScene: {
          title: 'Scene B',
          text: 'Updated scene from server.',
          choices: [{ id: 'c2', text: 'Option 2' }],
        },
        steps: [],
      })

    simulationsApi.choose.mockRejectedValueOnce(new ApiRequestError('Stale revision', { status: 409 }))

    renderWithAuth(
      <Routes>
        <Route path="/simulation-runs/:runId" element={<SimulationRunPage />} />
      </Routes>,
      { route: '/simulation-runs/run1' },
    )

    expect(await screen.findByRole('heading', { name: 'Scene A' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Option 1/i }))

    expect(await screen.findByRole('heading', { name: 'Scene B' })).toBeInTheDocument()
    expect(screen.getByText('Your run was updated from another session. Showing the latest scene.')).toBeInTheDocument()
  })

  it('shows an error alert when choice submission fails with a non-409 error', async () => {
    simulationsApi.get.mockResolvedValue({ id: 'sim1', title: 'Flood Response' })
    simulationsApi.run.mockResolvedValueOnce({
      id: 'run1',
      simulation: 'sim1',
      runNumber: 1,
      status: 'in_progress',
      revision: 0,
      currentScene: {
        title: 'Scene A',
        text: 'Initial scene.',
        choices: [{ id: 'c1', text: 'Option 1' }],
      },
      steps: [],
    })
    simulationsApi.choose.mockRejectedValueOnce(new ApiRequestError('Server error', { status: 500 }))

    renderWithAuth(
      <Routes>
        <Route path="/simulation-runs/:runId" element={<SimulationRunPage />} />
      </Routes>,
      { route: '/simulation-runs/run1' },
    )

    expect(await screen.findByRole('heading', { name: 'Scene A' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Option 1/i }))
    expect(await screen.findByText('Server error')).toBeInTheDocument()
  })
})

describe('SimulationHistoryPage & ModuleSimulations', () => {
  it('renders learner simulation history and module simulations', async () => {
    simulationsApi.myRuns.mockResolvedValue({
      runs: [
        {
          id: 'r1',
          simulation: 'sim1',
          simulationTitle: 'Cyclone Prep',
          runNumber: 1,
          status: 'completed',
          outcome: 'partial',
          pointsEarned: 12,
          maxPoints: 20,
          completedAt: '2026-12-20T12:00:00.000Z',
        },
      ],
      pagination: { page: 1, totalPages: 1, total: 1, limit: 20 },
    })
    simulationsApi.list.mockResolvedValue({
      simulations: [{ id: 'sim1', title: 'Cyclone Prep', sceneCount: 3, maxRuns: 3, myRuns: { remaining: 2 } }],
    })

    renderWithAuth(
      <>
        <SimulationHistoryPage />
        <ModuleSimulations moduleId="m1" />
      </>,
    )

    await waitFor(() => expect(screen.getAllByText(/Cyclone Prep/)).toHaveLength(2))
    expect(screen.getByText('Partially safe outcome')).toBeInTheDocument()
    expect(screen.getByText('2 of 3 left')).toBeInTheDocument()
  })
})

describe('Navigation and role restrictions', () => {
  it('shows Simulations to learners and hides Manage simulations; denies /manage/simulations to students', () => {
    renderWithAuth(
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/simulations" element={<p>Simulations route</p>} />
          <Route element={<ProtectedRoute roles={[ROLES.SUPER_ADMIN, ROLES.INSTITUTION_ADMIN]} />}>
            <Route path="/manage/simulations" element={<p>Admin simulations</p>} />
          </Route>
        </Route>
      </Routes>,
      { route: '/manage/simulations', user: makeUser(ROLES.STUDENT) },
    )

    expect(screen.getByRole('link', { name: 'Simulations' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Manage simulations' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: "You don't have access to this page" })).toBeInTheDocument()
  })
})
