import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ROLES } from '../../constants/roles'
import { learningApi } from '../learning/api/learningApi'
import { AuthContext } from '../auth/context/AuthContext'
import { PRIVACY_NOTICE_VERSION } from '../privacy/privacyNotice'
import { SimulationEditorPage } from '../../pages/SimulationEditorPage'
import { SimulationResultsPage } from '../../pages/SimulationResultsPage'
import { ApiRequestError } from '../../services/apiClient'
import { reviewApi } from '../review/api/reviewApi'
import { simulationsApi } from './api/simulationsApi'
import { groupProblemsByScene, scenarioProblems } from './graphValidation'

vi.mock('./api/simulationsApi', () => ({
  simulationsApi: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    setStatus: vi.fn(),
    remove: vi.fn(),
    getScenario: vi.fn(),
    saveScenario: vi.fn(),
    results: vi.fn(),
    start: vi.fn(),
    choose: vi.fn(),
  },
}))

vi.mock('../review/api/reviewApi', () => ({
  reviewApi: {
    history: vi.fn(),
    submit: vi.fn(),
    approve: vi.fn(),
    requestChanges: vi.fn(),
    addComment: vi.fn(),
  },
}))

vi.mock('../learning/api/learningApi', () => ({
  learningApi: {
    list: vi.fn(),
  },
}))

const accepted = { noticeVersion: PRIVACY_NOTICE_VERSION, waitingForGuardianConsent: false }
const makeAdmin = (role = ROLES.INSTITUTION_ADMIN) => ({
  id: 'admin1',
  name: 'Admin User',
  role,
  institution: 'inst1',
  mustChangePassword: false,
  privacy: accepted,
})

const renderWithAdmin = (ui, { route = '/', user = makeAdmin() } = {}) =>
  render(
    <AuthContext.Provider value={{ status: 'authenticated', user, retrySession: () => {}, logout: async () => {} }}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </AuthContext.Provider>,
  )

afterEach(() => {
  vi.clearAllMocks()
})

describe('scenarioProblems & groupProblemsByScene', () => {
  it('detects loops, unreachable scenes, and insufficient choices grouped by scene', () => {
    const problems = scenarioProblems({
      startScene: 'start',
      scenes: [
        {
          key: 'start',
          type: 'decision',
          title: 'Start',
          text: 'Choose',
          choices: [{ text: 'Loop', nextScene: 'start', feedback: 'Bad', safetyRating: 'unsafe', points: 0 }],
        },
        {
          key: 'orphan',
          type: 'ending',
          title: 'Orphan Ending',
          text: 'End',
          outcome: 'safe',
          debrief: 'Done',
        },
      ],
    })

    const { byScene } = groupProblemsByScene(problems)
    expect(byScene.start.some((m) => m.includes('2–4 choices'))).toBe(true)
    expect(byScene.start.some((m) => m.includes("can't loop"))).toBe(true)
    expect(byScene.orphan.some((m) => m.includes("can't be reached"))).toBe(true)
  })
})

describe('SimulationEditorPage', () => {
  it('creates a new draft simulation and navigates to editor', async () => {
    learningApi.list.mockResolvedValue({
      modules: [{ id: 'mod1', title: 'Fire Safety', scope: 'institution', status: 'published', canManage: true }],
    })
    simulationsApi.create.mockResolvedValue({ id: 'sim1', title: 'Hallway Fire' })

    renderWithAdmin(
      <Routes>
        <Route path="/manage/simulations/new" element={<SimulationEditorPage />} />
        <Route path="/manage/simulations/:simulationId" element={<p>Editor screen</p>} />
      </Routes>,
      { route: '/manage/simulations/new' },
    )

    await waitFor(() => expect(screen.getByRole('option', { name: /Fire Safety/ })).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('Learning module'), { target: { value: 'mod1' } })
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Hallway Fire' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create simulation' }))

    await waitFor(() =>
      expect(simulationsApi.create).toHaveBeenCalledWith({
        learningModule: 'mod1',
        title: 'Hallway Fire',
        description: null,
        maxRuns: 3,
        sourceReferences: [],
      }),
    )
    expect(await screen.findByText('Editor screen')).toBeInTheDocument()
  })

  it('adds scenes/choices, keeps unsaved data on save failure, and previews draft without creating a run', async () => {
    simulationsApi.get.mockResolvedValue({
      id: 'sim1',
      title: 'Hallway Fire',
      learningModule: 'mod1',
      moduleTitle: 'Fire Safety',
      scope: 'institution',
      status: 'draft',
      sceneCount: 2,
      maxRuns: 3,
      canManage: true,
      hasRuns: false,
    })
    simulationsApi.getScenario.mockResolvedValue({
      startScene: 'start',
      scenes: [
        {
          key: 'start',
          type: 'decision',
          title: 'Smoke',
          text: 'Smoke in the hall.',
          choices: [
            {
              id: 'c1',
              text: 'Crawl low',
              nextScene: 'safe-exit',
              feedback: 'Good choice.',
              safetyRating: 'safe',
              points: 10,
            },
          ],
        },
        {
          key: 'safe-exit',
          type: 'ending',
          title: 'Outside',
          text: 'You exited safely.',
          outcome: 'safe',
          debrief: 'Stay low in smoke.',
        },
      ],
    })
    simulationsApi.saveScenario.mockRejectedValueOnce(new ApiRequestError('Validation failed', { status: 400 }))
    reviewApi.history.mockResolvedValue({ status: 'draft', comments: [], revisions: [] })

    renderWithAdmin(
      <Routes>
        <Route path="/manage/simulations/:simulationId" element={<SimulationEditorPage />} />
      </Routes>,
      { route: '/manage/simulations/sim1' },
    )

    expect(await screen.findByRole('heading', { name: 'Hallway Fire' })).toBeInTheDocument()

    // Edit title in memory
    const titleInput = screen.getByLabelText('Scene title')
    fireEvent.change(titleInput, { target: { value: 'Dense Smoke' } })

    // Save fails — unsaved edit must remain
    fireEvent.click(screen.getByRole('button', { name: 'Save scenario' }))
    expect(await screen.findByText('Validation failed')).toBeInTheDocument()
    expect(screen.getByLabelText('Scene title')).toHaveValue('Dense Smoke')

    // Draft preview uses unsaved edits and never calls start/choose
    fireEvent.click(screen.getByRole('button', { name: 'Preview draft' }))
    expect(await screen.findByText(/Draft preview mode/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Dense Smoke' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Crawl low/i }))
    expect(await screen.findByRole('heading', { name: 'Outside' })).toBeInTheDocument()
    expect(screen.getByText('Preview score: 10 pts')).toBeInTheDocument()
    expect(simulationsApi.start).not.toHaveBeenCalled()
    expect(simulationsApi.choose).not.toHaveBeenCalled()
  })

  it('displays server 409 submit-for-review problems grouped by scene', async () => {
    simulationsApi.get.mockResolvedValue({
      id: 'sim1',
      title: 'Hallway Fire',
      learningModule: 'mod1',
      moduleTitle: 'Fire Safety',
      scope: 'institution',
      status: 'draft',
      sceneCount: 1,
      maxRuns: 3,
      canManage: true,
      hasRuns: false,
    })
    simulationsApi.getScenario.mockResolvedValue({
      startScene: 'start',
      scenes: [{ key: 'start', type: 'decision', title: 'Smoke', text: 'Smoke in hall.', choices: [] }],
    })
    reviewApi.history.mockResolvedValue({ status: 'draft', comments: [], revisions: [] })
    reviewApi.submit.mockRejectedValueOnce(
      new ApiRequestError("This simulation can't be submitted for review yet.", {
        status: 409,
        details: [
          { field: null, message: 'Add at least one ending' },
          { field: 'start', message: 'Scene "Smoke": needs 2–4 choices (it has 0)' },
        ],
      }),
    )

    renderWithAdmin(
      <Routes>
        <Route path="/manage/simulations/:simulationId" element={<SimulationEditorPage />} />
      </Routes>,
      { route: '/manage/simulations/sim1' },
    )

    expect(await screen.findByRole('heading', { name: 'Hallway Fire' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }))

    expect(await screen.findByText("This simulation can't be submitted for review yet.")).toBeInTheDocument()
    expect(screen.getByText('Add at least one ending')).toBeInTheDocument()
    expect(screen.getByText('Scene "Smoke": needs 2–4 choices (it has 0)')).toBeInTheDocument()
  })
})

describe('SimulationResultsPage', () => {
  it('displays outcome counts, distribution, most common unsafe choices, and paginated runs', async () => {
    simulationsApi.get.mockResolvedValue({
      id: 'sim1',
      title: 'Hallway Fire',
      canManage: true,
    })
    simulationsApi.results.mockResolvedValue({
      analytics: {
        outcomeCounts: { total: 4, safe: 2, partial: 1, unsafe: 1, inProgress: 0 },
        commonUnsafeChoices: [
          { sceneKey: 'start', sceneTitle: 'Smoke', choiceText: 'Take the elevator', count: 3 },
        ],
      },
      runs: [
        {
          id: 'run1',
          learner: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com' },
          runNumber: 1,
          status: 'completed',
          outcome: 'unsafe',
          pointsEarned: 0,
          maxPoints: 20,
          completedAt: '2026-12-21T08:00:00.000Z',
        },
      ],
      pagination: { page: 1, totalPages: 1, total: 1, limit: 25 },
    })

    renderWithAdmin(
      <Routes>
        <Route path="/manage/simulations/:simulationId/results" element={<SimulationResultsPage />} />
      </Routes>,
      { route: '/manage/simulations/sim1/results', user: makeAdmin(ROLES.INSTITUTION_ADMIN) },
    )

    expect(await screen.findByText('Runs and outcome analytics for learners in your institution.')).toBeInTheDocument()
    expect(screen.getByText('Outcome distribution')).toBeInTheDocument()
    expect(screen.getByText(/Most common unsafe choice: “Take the elevator”/)).toBeInTheDocument()
    expect(screen.getByText('3 selections')).toBeInTheDocument()
    expect(screen.getByText('Asha Rao')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View' })).toHaveAttribute('href', '/simulation-runs/run1')
  })

  it('handles empty runs and no unsafe choices cleanly', async () => {
    simulationsApi.get.mockResolvedValue({ id: 'sim1', title: 'Empty Sim', canManage: true })
    simulationsApi.results.mockResolvedValue({
      analytics: {
        outcomeCounts: { total: 0, safe: 0, partial: 0, unsafe: 0, inProgress: 0 },
        commonUnsafeChoices: [],
      },
      runs: [],
      pagination: { page: 1, totalPages: 1, total: 0, limit: 25 },
    })

    renderWithAdmin(
      <Routes>
        <Route path="/manage/simulations/:simulationId/results" element={<SimulationResultsPage />} />
      </Routes>,
      { route: '/manage/simulations/sim1/results', user: makeAdmin(ROLES.SUPER_ADMIN) },
    )

    expect(await screen.findByText('No unsafe choices have been recorded across accessible runs yet.')).toBeInTheDocument()
    expect(screen.getByText('No runs yet')).toBeInTheDocument()
  })
})
