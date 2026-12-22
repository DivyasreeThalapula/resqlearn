import { render, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { navGroups } from '../components/layout/navigation'
import { ButtonLink } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { ROLES } from '../constants/roles'
import { AuthContext } from '../features/auth/context/AuthContext'
import { LearnerDashboard } from '../features/learner/LearnerDashboard'
import { ProgressRing } from '../features/learning/components/ProgressBar'

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('../services/apiClient', () => ({ apiClient: api }))

const t = (key) => key
const linksFor = (role) => navGroups(role, t).flatMap((g) => g.items.map((i) => i.to))

describe('navigation per role', () => {
  it('students get one home (their learner dashboard), learning pages and saved modules, but no admin pages', () => {
    const links = linksFor(ROLES.STUDENT)
    expect(links).toContain('/dashboard')
    expect(links).not.toContain('/learner-home')
    expect(links).toEqual(expect.arrayContaining(['/learn', '/quizzes', '/simulations', '/assignments', '/certificates', '/offline']))
    expect(links.some((to) => to.startsWith('/manage') || to.startsWith('/reports'))).toBe(false)
  })

  it('teachers keep "My learning" next to their class dashboard', () => {
    expect(linksFor(ROLES.TEACHER)).toEqual(expect.arrayContaining(['/dashboard', '/learner-home', '/assignments']))
  })

  it('admins reach their existing report pages from the menu', () => {
    expect(linksFor(ROLES.INSTITUTION_ADMIN)).toEqual(expect.arrayContaining(['/manage/reports', '/manage/modules', '/manage/review']))
    expect(linksFor(ROLES.SUPER_ADMIN)).toContain('/reports/platform')
    expect(linksFor(ROLES.SUPER_ADMIN)).not.toContain('/assignments')
  })

  it('never lists the same page twice', () => {
    for (const role of Object.values(ROLES)) {
      const links = linksFor(role)
      expect(new Set(links).size, role).toBe(links.length)
    }
  })
})

describe('shared components', () => {
  it('EmptyState accepts `description` as well as `message` (the teacher dashboard passed `description`)', () => {
    render(<EmptyState title="No classes assigned" description="Ask your administrator." />)
    expect(screen.getByText('Ask your administrator.')).toBeInTheDocument()
  })

  it('Pagination works out the number of pages when the API leaves totalPages out', () => {
    render(<Pagination pagination={{ page: 1, limit: 20, total: 45 }} onPageChange={() => {}} itemLabel="students" />)
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
  })

  it('ProgressRing exposes its value to assistive technology', () => {
    render(<ProgressRing value={66.6} label="Module progress" />)
    expect(screen.getByRole('progressbar', { name: 'Module progress' })).toHaveAttribute('aria-valuenow', '67')
  })

  it('ButtonLink is a real link with the button look', () => {
    render(
      <MemoryRouter>
        <ButtonLink to="/learn" icon="book">Explore</ButtonLink>
      </MemoryRouter>,
    )
    const link = screen.getByRole('link', { name: 'Explore' })
    expect(link).toHaveAttribute('href', '/learn')
    expect(link.className).toMatch(/min-h-11/)
  })
})

describe('learner dashboard', () => {
  const home = {
    isPublicLearner: false,
    continueLearning: [{ moduleId: 'm2', title: 'Staying safe in floods', category: 'flood', completionPercentage: 67 }],
    assignments: [{ _id: 'a1', className: 'Class 8B', contentType: 'quiz', contentId: 'q1', dueAt: null, status: 'overdue' }],
    recentQuizzes: [{ attemptId: 'at1', quizTitle: 'Earthquake basics', percentage: 90, passed: true }],
    recentSimulations: [],
    completedModules: [{ moduleId: 'm1', title: 'Earthquake safety', category: 'earthquake' }],
    suggestedModules: [{ moduleId: 'm3', title: 'Fire drills', category: 'fire', difficulty: 'beginner', estimatedDuration: 20 }],
    certificates: [{ id: 'c1' }],
    badges: [{ hazard: 'earthquake', completedModules: 1, earned: true }],
  }
  beforeEach(() => api.get.mockReset())

  const renderDashboard = () =>
    render(
      <AuthContext.Provider value={{ user: { id: 'u1', name: 'Asha Rao', role: ROLES.STUDENT } }}>
        <MemoryRouter>
          <LearnerDashboard />
        </MemoryRouter>
      </AuthContext.Provider>,
    )

  it('shows the real data from /learner/home: next step, assignments, results and badges', async () => {
    api.get.mockResolvedValue({ data: { data: home } })
    const { container } = renderDashboard()
    expect(api.get).toHaveBeenCalledWith('/learner/home', expect.anything())
    expect(await screen.findByRole('link', { name: /Continue learning/ })).toHaveAttribute('href', '/learn/m2')
    expect(screen.getByText(/Hi|Good (morning|afternoon|evening), Asha!/)).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Staying safe in floods progress' })).toHaveAttribute('aria-valuenow', '67')
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Earthquake basics/ })).toHaveAttribute('href', '/quiz-attempts/at1')
    const badges = screen.getByRole('heading', { name: 'Your hazard badges' }).closest('div.rounded-2xl') ?? document.body
    expect(within(badges).getByText('earned, 1 completed')).toBeInTheDocument()
    expect(within(badges).getAllByText('not earned yet').length).toBeGreaterThan(5)
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(results.violations.map((v) => v.id)).toEqual([])
  })

  it('offers a retry when the home data can’t be loaded', async () => {
    api.get.mockRejectedValue(new Error('Network down'))
    renderDashboard()
    expect(await screen.findByRole('alert')).toHaveTextContent('Network down')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    api.get.mockResolvedValue({ data: { data: home } })
    screen.getByRole('button', { name: 'Try again' }).click()
    await waitFor(() => expect(screen.getByText('Staying safe in floods')).toBeInTheDocument())
  })
})
