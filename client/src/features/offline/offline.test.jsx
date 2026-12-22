import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { cwd } from 'node:process'
import { resolve } from 'node:path'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/context/AuthContext'
import { LessonContent } from '../learning/components/LessonContent'
import { ProtectedRoute } from '../../routes/ProtectedRoute'
import { PRIVACY_NOTICE_VERSION } from '../privacy/privacyNotice'
import { OfflineContext } from './OfflineContext'
import {
  clearUserData,
  createMemoryBackend,
  getSavedModule,
  listQueuedChanges,
  listSavedModules,
  saveModuleBundle,
  setOfflineBackend,
} from './offlineStore'
import { applyToProgress, queueLessonCompletion, syncQueuedChanges } from './syncQueue'

const quizApi = vi.hoisted(() => ({ attempt: vi.fn(), get: vi.fn(), submit: vi.fn(), saveAnswer: vi.fn() }))
const simApi = vi.hoisted(() => ({ run: vi.fn(), get: vi.fn(), choose: vi.fn() }))
vi.mock('../quizzes/api/quizzesApi', () => ({ quizzesApi: quizApi }))
vi.mock('../simulations/api/simulationsApi', () => ({ simulationsApi: simApi }))

const bundle = (id = 'm1', extra = {}) => ({
  module: { id, title: `Module ${id}`, description: 'Stay safe.' },
  lessons: [{ id: 'l1', title: 'Lesson one', content: 'Text.' }, { id: 'l2', title: 'Lesson two', content: 'More.' }],
  progress: { module: id, completedLessons: [], completedCount: 0, totalLessons: 2, completionPercentage: 0 },
  savedAt: '2026-12-22T10:00:00.000Z',
  ...extra,
})

beforeEach(() => {
  vi.clearAllMocks()
  setOfflineBackend(createMemoryBackend())
})

describe('saved modules on this device', () => {
  it('are kept per user: one learner never sees another learner’s copies', async () => {
    await saveModuleBundle('asha', bundle('m1'))
    await saveModuleBundle('ravi', bundle('m2'))
    expect((await listSavedModules('asha')).map((m) => m.id)).toEqual(['m1'])
    expect(await getSavedModule('ravi', 'm1')).toBeNull()
  })

  it('logging out removes saved modules but keeps changes that still need to sync', async () => {
    await saveModuleBundle('asha', bundle('m1'))
    await queueLessonCompletion('asha', { moduleId: 'm1', lessonId: 'l1', completed: true })
    await clearUserData('asha', { keepQueue: true })
    expect(await listSavedModules('asha')).toEqual([])
    expect(await listQueuedChanges('asha')).toHaveLength(1)
  })
})

describe('progress made offline', () => {
  it('is queued with the time it happened, and shown in the saved copy straight away', async () => {
    await saveModuleBundle('asha', bundle('m1'))
    await queueLessonCompletion('asha', { moduleId: 'm1', lessonId: 'l1', completed: true })
    const [change] = await listQueuedChanges('asha')
    expect(change).toMatchObject({ moduleId: 'm1', lessonId: 'l1', action: 'complete' })
    expect(Number.isNaN(Date.parse(change.occurredAt))).toBe(false)
    expect((await getSavedModule('asha', 'm1')).progress).toMatchObject({ completedLessons: ['l1'], completionPercentage: 50 })
  })

  it('syncs when back online; whatever the server answered for leaves the queue', async () => {
    await queueLessonCompletion('asha', { moduleId: 'm1', lessonId: 'l1', completed: true })
    await queueLessonCompletion('asha', { moduleId: 'm1', lessonId: 'l2', completed: true })
    const client = {
      post: vi.fn(async (url, { changes }) => ({
        data: { results: changes.map((c, i) => ({ id: c.id, status: i === 0 ? 'applied' : 'duplicate' })), progress: [] },
      })),
    }
    const outcome = await syncQueuedChanges('asha', client)
    expect(client.post).toHaveBeenCalledWith('/progress/sync', { changes: expect.any(Array) })
    expect(client.post.mock.calls[0][1].changes[0]).not.toHaveProperty('userId')
    expect(outcome).toMatchObject({ sent: 2, remaining: 0 })
    // Syncing again sends nothing (no duplicate submissions).
    expect((await syncQueuedChanges('asha', client)).sent).toBe(0)
    expect(client.post).toHaveBeenCalledTimes(1)
  })

  it('keeps everything queued when the network fails, for the next try', async () => {
    await queueLessonCompletion('asha', { moduleId: 'm1', lessonId: 'l1', completed: true })
    const client = { post: vi.fn().mockRejectedValue(new Error('Network Error')) }
    await expect(syncQueuedChanges('asha', client)).rejects.toThrow()
    expect(await listQueuedChanges('asha')).toHaveLength(1)
  })

  it('computes progress the same way as the server (rounded down)', () => {
    const progress = { completedLessons: ['a'], totalLessons: 3 }
    expect(applyToProgress(progress, 'b', true)).toMatchObject({ completedCount: 2, completionPercentage: 66 })
    expect(applyToProgress(progress, 'a', false)).toMatchObject({ completedCount: 0, completionPercentage: 0 })
  })
})

const offline = (value = {}) => ({
  online: false,
  pendingCount: 0,
  syncing: false,
  syncError: false,
  syncNow: vi.fn(),
  recordCompletion: vi.fn(),
  saveModule: vi.fn(),
  removeModule: vi.fn(),
  isModuleSaved: vi.fn().mockResolvedValue(false),
  refreshPending: vi.fn(),
  ...value,
})

describe('quizzes and simulations need a connection', () => {
  it('a quiz can’t be answered or submitted offline', async () => {
    const { QuizAttemptPage } = await import('../../pages/QuizAttemptPage')
    quizApi.attempt.mockResolvedValue({
      id: 'a1', quiz: 'q1', status: 'in_progress', expiresAt: null, answers: {},
      questions: [{ id: 'q', text: 'Where do you shelter?', marks: 1, options: [{ id: 'o1', text: 'Under a desk' }] }],
    })
    quizApi.get.mockResolvedValue({ id: 'q1', title: 'Quiz' })
    render(
      <OfflineContext.Provider value={offline()}>
        <MemoryRouter initialEntries={['/quiz-attempts/a1']}>
          <Routes><Route path="/quiz-attempts/:attemptId" element={<QuizAttemptPage />} /></Routes>
        </MemoryRouter>
      </OfflineContext.Provider>,
    )
    expect(await screen.findByRole('button', { name: 'Submit quiz' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: /Under a desk/ })).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent(/need an internet connection/)
    expect(quizApi.submit).not.toHaveBeenCalled()
  })

  it('a simulation choice can’t be made offline', async () => {
    const { SimulationRunPage } = await import('../../pages/SimulationRunPage')
    simApi.run.mockResolvedValue({
      id: 'r1', simulation: 's1', status: 'in_progress', runNumber: 1, revision: 0, steps: [],
      currentScene: { title: 'Smoke', text: 'The alarm rings.', choices: [{ id: 'c1', text: 'Crawl low' }] },
    })
    simApi.get.mockResolvedValue({ id: 's1', title: 'Fire drill' })
    render(
      <OfflineContext.Provider value={offline()}>
        <MemoryRouter initialEntries={['/simulation-runs/r1']}>
          <Routes><Route path="/simulation-runs/:runId" element={<SimulationRunPage />} /></Routes>
        </MemoryRouter>
      </OfflineContext.Provider>,
    )
    const choice = await screen.findByRole('button', { name: /Crawl low/ })
    expect(choice).toBeDisabled()
    fireEvent.click(choice)
    expect(simApi.choose).not.toHaveBeenCalled()
  })
})

describe('data saver', () => {
  const lesson = { title: 'Floods', content: 'Move to higher ground.', imageUrl: 'https://example.org/flood.jpg', videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }
  const withUser = (dataSaver, online = true) =>
    render(
      <AuthContext.Provider value={{ user: { preferences: { dataSaver } } }}>
        <OfflineContext.Provider value={offline({ online })}>
          <LessonContent lesson={lesson} />
        </OfflineContext.Provider>
      </AuthContext.Provider>,
    )

  it('holds back images and videos until the learner taps', () => {
    const { container } = withUser(true)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('iframe')).toBeNull()
    expect(screen.getByText('Move to higher ground.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Load image' }))
    expect(container.querySelector('img')).not.toBeNull()
  })

  it('loads media normally when it is off', () => {
    const { container } = withUser(false)
    expect(container.querySelector('img')).not.toBeNull()
  })

  it('offline, media is replaced by a note and can’t be requested', () => {
    const { container } = withUser(false, false)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Load image' })).toBeNull()
  })
})

describe('opening the app without a connection', () => {
  const renderAt = (path) =>
    render(
      <AuthContext.Provider
        value={{ status: 'offline', user: { id: 'u1', role: 'student', privacy: { noticeVersion: PRIVACY_NOTICE_VERSION }, security: {} }, retrySession: vi.fn() }}
      >
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/offline" element={<p>Saved modules list</p>} />
              <Route path="/dashboard" element={<p>Dashboard</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )

  it('opens the saved modules', () => {
    renderAt('/offline')
    expect(screen.getByText('Saved modules list')).toBeInTheDocument()
  })

  it('explains that other pages need the connection', () => {
    renderAt('/dashboard')
    expect(screen.queryByText('Dashboard')).toBeNull()
    expect(screen.getByRole('link', { name: 'Saved for offline' })).toHaveAttribute('href', '/offline')
  })
})

describe('service worker', () => {
  // Runs public/sw.js against fake browser APIs and records what it does.
  const loadWorker = () => {
    const listeners = {}
    const stored = new Map()
    const cache = {
      put: vi.fn(async (key, response) => stored.set(typeof key === 'string' ? key : new URL(key.url).pathname, response)),
      match: vi.fn(async (key) => stored.get(typeof key === 'string' ? key : new URL(key.url).pathname)),
      addAll: vi.fn(),
      keys: vi.fn(async () => []),
      delete: vi.fn(),
    }
    const scope = {
      self: { addEventListener: (type, fn) => (listeners[type] = fn), location: { origin: 'https://app.example' }, skipWaiting: vi.fn(), clients: { claim: vi.fn() } },
      caches: { open: vi.fn(async () => cache), match: cache.match, keys: vi.fn(async () => []), delete: vi.fn() },
      fetch: vi.fn(),
      Response,
      URL,
    }
    const source = readFileSync(resolve(cwd(), 'public/sw.js'), 'utf8')
    new Function(...Object.keys(scope), source)(...Object.values(scope))
    const dispatch = (request) => {
      let responded = null
      listeners.fetch({ request, respondWith: (promise) => (responded = promise) })
      return responded
    }
    return { dispatch, scope, cache, stored }
  }

  it('never handles or stores API requests', () => {
    const { dispatch, cache } = loadWorker()
    for (const path of ['/api/auth/me', '/api/modules/123/offline', '/api/progress/sync']) {
      expect(dispatch({ url: `https://app.example${path}`, method: 'GET', mode: 'cors' })).toBeNull()
    }
    expect(dispatch({ url: 'https://app.example/api/x', method: 'POST', mode: 'cors' })).toBeNull()
    expect(cache.put).not.toHaveBeenCalled()
  })

  it('serves the saved app page when a navigation fails offline', async () => {
    const { dispatch, scope, stored } = loadWorker()
    stored.set('/index.html', 'SHELL')
    scope.fetch.mockRejectedValue(new TypeError('offline'))
    await expect(dispatch({ url: 'https://app.example/offline/m1', method: 'GET', mode: 'navigate' })).resolves.toBe('SHELL')
  })

  it('leaves other sites alone', () => {
    const { dispatch } = loadWorker()
    expect(dispatch({ url: 'https://www.youtube-nocookie.com/embed/x', method: 'GET', mode: 'no-cors' })).toBeNull()
  })
})

describe('recording completions through the provider', () => {
  it('queues instead of failing when the request can’t reach the server', async () => {
    const { OfflineProvider } = await import('./OfflineProvider')
    const { useOffline } = await import('./useOffline')
    const { learningApi } = await import('../learning/api/learningApi')
    const spy = vi.spyOn(learningApi, 'setLessonCompleted').mockRejectedValue(Object.assign(new Error('Network'), { status: 0 }))
    let api
    const Probe = () => {
      api = useOffline()
      return <p>pending: {api.pendingCount}</p>
    }
    render(
      <AuthContext.Provider value={{ user: { id: 'asha' } }}>
        <OfflineProvider>
          <Probe />
        </OfflineProvider>
      </AuthContext.Provider>,
    )
    const result = await api.recordCompletion({ moduleId: 'm1', lessonId: 'l1', completed: true, progress: bundle().progress })
    expect(result.queued).toBe(true)
    expect(result.progress.completedLessons).toEqual(['l1'])
    await waitFor(() => expect(screen.getByText('pending: 1')).toBeInTheDocument())

    // A real error from the server is shown, not queued.
    spy.mockRejectedValue(Object.assign(new Error('Not found'), { status: 404 }))
    await expect(api.recordCompletion({ moduleId: 'm1', lessonId: 'l2', completed: true, progress: null })).rejects.toThrow('Not found')
  })
})
