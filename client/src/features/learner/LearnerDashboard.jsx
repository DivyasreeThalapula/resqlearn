import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Icon } from '../../components/ui/Icon'
import { Illustration } from '../../components/ui/Illustration'
import { Skeleton } from '../../components/ui/Skeleton'
import { useApiData } from '../../hooks/useApiData'
import { apiClient } from '../../services/apiClient'
import { useAuth } from '../auth/useAuth'
import { ProgressRing } from '../learning/components/ProgressBar'
import { CATEGORIES, DIFFICULTIES, formatMinutes, hazardStyle, labelOf } from '../learning/constants'
import { OutcomeBadge } from '../simulations/components/SimulationBadges'

const loadHome = (signal) => apiClient.get('/learner/home', { signal }).then((r) => r.data.data)

const STATUS = {
  done: { label: 'Done', tone: 'green' },
  overdue: { label: 'Overdue', tone: 'red' },
  due_soon: { label: 'Due soon', tone: 'amber' },
  assigned: { label: 'Assigned', tone: 'blue' },
}
const CONTENT = {
  module: { label: 'Module', icon: 'book', path: (id) => `/learn/${id}` },
  quiz: { label: 'Quiz', icon: 'quiz', path: (id) => `/quizzes/${id}` },
  simulation: { label: 'Simulation', icon: 'compass', path: (id) => `/simulations/${id}` },
}

const greeting = (date = new Date()) => {
  const hour = date.getHours()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}
const shortDate = (value) => (value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : null)

function HazardIcon({ category, size = 'md' }) {
  const { iconName, colors } = hazardStyle(category)
  return (
    <span
      className={`flex shrink-0 items-center justify-center ${colors.soft} ${colors.icon} ${
        size === 'sm' ? 'size-9 rounded-xl' : 'size-11 rounded-2xl'
      }`}
    >
      <Icon name={iconName} className={size === 'sm' ? 'size-4.5' : 'size-5.5'} />
    </span>
  )
}

function HeroStat({ icon, value, label }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-2xl bg-white/80 px-3 py-3 shadow-xs ring-1 ring-brand-100 sm:flex-row sm:items-center sm:gap-3 sm:px-4">
      <span className="flex size-8 items-center justify-center rounded-xl bg-alert-100 text-alert-700 sm:size-9">
        <Icon name={icon} className="size-4.5" />
      </span>
      <div className="min-w-0">
        <p className="text-xl leading-none font-black text-slate-900 tabular-nums">{value}</p>
        <p className="mt-1 text-xs leading-tight font-bold text-slate-600">{label}</p>
      </div>
    </div>
  )
}

function Hero({ user, data }) {
  const firstName = user.name.split(' ')[0]
  const next = data?.continueLearning?.[0]
  const earnedBadges = data?.badges?.filter((b) => b.earned !== false).length ?? 0
  return (
    <section className="animate-rise-in relative overflow-hidden rounded-3xl bg-brand-50 px-5 py-7 ring-1 ring-brand-100 sm:px-8 sm:py-8">
      <span className="pointer-events-none absolute -top-20 -right-16 size-72 rounded-full bg-brand-100/80" aria-hidden="true" />
      <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]">
        <div>
          <p className="text-xs font-extrabold tracking-[0.14em] text-alert-700 uppercase">Learn. Prepare. Respond.</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
            {greeting()}, {firstName}!
          </h1>
          <p className="mt-2 max-w-xl text-slate-700">
            {next
              ? `Ready to pick up “${next.title}”? You're ${next.completionPercentage}% of the way there.`
              : 'Learn what to do before, during and after disasters, one short lesson at a time.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {next ? (
              <ButtonLink to={`/learn/${next.moduleId}`} size="lg" iconRight="arrowRight" className="w-full sm:w-auto">
                Continue learning
              </ButtonLink>
            ) : (
              <ButtonLink to="/learn" size="lg" iconRight="arrowRight" className="w-full sm:w-auto">
                Explore modules
              </ButtonLink>
            )}
            <ButtonLink to="/simulations" variant="secondary" size="lg" icon="compass" className="w-full sm:w-auto">
              Try a simulation
            </ButtonLink>
          </div>
          {data && (
            <div className="mt-6 grid max-w-xl grid-cols-3 gap-2.5 sm:gap-3">
              <HeroStat icon="checkCircle" value={data.completedModules.length} label="Modules completed" />
              <HeroStat icon="star" value={earnedBadges} label="Hazard badges" />
              <HeroStat icon="award" value={data.certificates?.length ?? 0} label="Certificates" />
            </div>
          )}
        </div>
        <Illustration name="learning" className="hidden h-52 w-72 md:block lg:w-80" />
      </div>
    </section>
  )
}

function ContinueLearning({ items }) {
  return (
    <Card>
      <CardHeader title="Continue where you left off" icon="play" />
      {items.length === 0 ? (
        <div className="mt-4">
          <EmptyState compact title="Nothing in progress" message="Start a module and it will appear here." action={<ButtonLink to="/learn" variant="soft" size="sm">Browse modules</ButtonLink>} />
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {items.map((m) => (
            <li key={m.moduleId}>
              <Link
                to={`/learn/${m.moduleId}`}
                className="group flex items-center gap-4 rounded-2xl p-2.5 transition-colors hover:bg-slate-50"
              >
                <HazardIcon category={m.category} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-extrabold text-slate-900 group-hover:text-brand-700">{m.title}</p>
                  <p className="text-xs font-semibold text-slate-500">
                    {hazardStyle(m.category).label}
                    {m.lastAccessedAt ? ` · last opened ${shortDate(m.lastAccessedAt)}` : ''}
                  </p>
                </div>
                <ProgressRing value={m.completionPercentage} size={52} stroke={6} label={`${m.title} progress`} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function AssignedWork({ items }) {
  return (
    <Card>
      <CardHeader
        title="Assigned work"
        icon="assignment"
        iconTone="sky"
        action={items.length > 0 && <ButtonLink to="/assignments" variant="ghost" size="sm" iconRight="chevronRight">All</ButtonLink>}
      />
      {items.length === 0 ? (
        <div className="mt-4">
          <EmptyState compact title="No class assignments yet" message="Work your teacher assigns will show up here." />
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {items.slice(0, 5).map((a) => {
            const content = CONTENT[a.contentType] ?? CONTENT.module
            const status = STATUS[a.status] ?? { label: a.status, tone: 'gray' }
            return (
              <li key={a._id}>
                <Link to={content.path(a.contentId)} className="group flex items-center gap-3 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <Icon name={content.icon} className="size-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-900 group-hover:text-brand-700">
                      {content.label}
                      {a.className ? ` · ${a.className}` : ''}
                    </p>
                    <p className="text-xs font-semibold text-slate-500">{a.dueAt ? `Due ${shortDate(a.dueAt)}` : 'No due date'}</p>
                  </div>
                  <Badge tone={status.tone} dot>
                    {status.label}
                  </Badge>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function BadgeCollection({ badges }) {
  const earned = new Map((badges ?? []).filter((b) => b.earned !== false).map((b) => [b.hazard, b.completedModules]))
  return (
    <Card>
      <CardHeader
        title="Your hazard badges"
        description="Complete a module about a hazard to earn its badge."
        icon="star"
        iconTone="amber"
        action={<ButtonLink to="/certificates" variant="ghost" size="sm" iconRight="chevronRight">Certificates</ButtonLink>}
      />
      <ul className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-x-2 gap-y-4">
        {CATEGORIES.filter((c) => c.value !== 'other').map((c) => {
          const count = earned.get(c.value)
          const { colors } = hazardStyle(c.value)
          return (
            <li key={c.value} className="flex flex-col items-center text-center">
              <span
                className={`relative flex size-14 items-center justify-center rounded-full ring-4 transition-transform ${
                  count ? `${colors.bg} ${colors.icon} ring-white shadow-md hover:scale-105` : 'bg-slate-100 text-slate-400 ring-white'
                }`}
                title={count ? `${c.label}: ${count} ${count === 1 ? 'module' : 'modules'} completed` : `${c.label}: not earned yet`}
              >
                <Icon name={c.iconName} className="size-6" />
                {!count && (
                  <span className="absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full bg-white text-slate-400 shadow-xs">
                    <Icon name="lock" className="size-3" />
                  </span>
                )}
              </span>
              <span className={`mt-1.5 text-[0.7rem] leading-tight font-extrabold ${count ? 'text-slate-800' : 'text-slate-500'}`}>
                {c.label}
              </span>
              <span className="sr-only">{count ? `earned, ${count} completed` : 'not earned yet'}</span>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function RecentResults({ quizzes, simulations }) {
  return (
    <Card>
      <CardHeader title="Recent results" icon="trophy" iconTone="amber" />
      {quizzes.length === 0 && simulations.length === 0 ? (
        <div className="mt-4">
          <EmptyState compact title="No results yet" message="Take a quiz or play a simulation to see how you did." />
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {quizzes.map((q) => (
            <li key={q.attemptId}>
              <Link to={`/quiz-attempts/${q.attemptId}`} className="group flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-slate-50">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon name="quiz" className="size-4.5" />
                </span>
                <span className="min-w-0 flex-1 truncate font-bold text-slate-900 group-hover:text-brand-700">{q.quizTitle}</span>
                <span className="font-black text-slate-900 tabular-nums">{q.percentage}%</span>
                {q.passed !== null && q.passed !== undefined && (
                  <Badge tone={q.passed ? 'green' : 'red'}>{q.passed ? 'Passed' : 'Not passed'}</Badge>
                )}
              </Link>
            </li>
          ))}
          {simulations.map((s) => (
            <li key={s.runId}>
              <Link to={`/simulation-runs/${s.runId}`} className="group flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-slate-50">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <Icon name="compass" className="size-4.5" />
                </span>
                <span className="min-w-0 flex-1 truncate font-bold text-slate-900 group-hover:text-brand-700">{s.simulationTitle}</span>
                {s.status === 'completed' ? (
                  <>
                    <span className="font-black text-slate-900 tabular-nums">
                      {s.pointsEarned}/{s.maxPoints}
                    </span>
                    <OutcomeBadge outcome={s.outcome} />
                  </>
                ) : (
                  <Badge tone="blue">In progress</Badge>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function Suggested({ modules }) {
  if (modules.length === 0) return null
  return (
    <section aria-labelledby="suggested-heading" className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="suggested-heading" className="text-xl font-extrabold text-slate-900">
            Suggested for you
          </h2>
          <p className="text-sm text-slate-600">Modules you haven't started yet.</p>
        </div>
        <ButtonLink to="/learn" variant="ghost" size="sm" iconRight="chevronRight">
          See all
        </ButtonLink>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => {
          const { colors, label } = hazardStyle(m.category)
          return (
            <li key={m.moduleId}>
              <Link
                to={`/learn/${m.moduleId}`}
                className="group flex h-full items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
              >
                <HazardIcon category={m.category} />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 leading-snug font-extrabold text-slate-900 group-hover:text-brand-700">{m.title}</p>
                  <p className="mt-1 text-xs font-bold text-slate-500">
                    <span className={colors.text}>{label}</span> · {labelOf(DIFFICULTIES, m.difficulty)} · {formatMinutes(m.estimatedDuration)}
                  </p>
                </div>
                <Icon name="chevronRight" className="size-5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function LoadingState() {
  return (
    <div className="grid gap-6 lg:grid-cols-2" role="status" aria-label="Loading your home">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ))}
    </div>
  )
}

/** A learner's home: what to do next, assigned work, results and badges (all from /learner/home). */
export function LearnerDashboard() {
  const { user } = useAuth()
  const load = useCallback((signal) => loadHome(signal), [])
  const { data, error, isLoading, reload } = useApiData(load)

  return (
    <div className="space-y-7">
      <Hero user={user} data={data} />
      {data?.isPublicLearner && (
        <Alert variant="info">You're learning on your own: explore global modules, quizzes and simulations anytime.</Alert>
      )}
      {error && !data && (
        <Alert variant="error" action={reload && <Button variant="secondary" size="sm" icon="refresh" onClick={reload}>Try again</Button>}>
          {error.message}
        </Alert>
      )}
      {!data && isLoading && <LoadingState />}
      {data && (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <ContinueLearning items={data.continueLearning} />
            <AssignedWork items={data.assignments} />
          </div>
          <BadgeCollection badges={data.badges} />
          <div className="grid gap-6 lg:grid-cols-2">
            <RecentResults quizzes={data.recentQuizzes} simulations={data.recentSimulations} />
            <Card>
              <CardHeader title="Completed modules" icon="checkCircle" iconTone="emerald" />
              {data.completedModules.length === 0 ? (
                <div className="mt-4">
                  <EmptyState compact title="None completed yet" message="Finish every lesson in a module to complete it." />
                </div>
              ) : (
                <ul className="mt-4 space-y-2">
                  {data.completedModules.map((m) => (
                    <li key={m.moduleId}>
                      <Link to={`/learn/${m.moduleId}`} className="group flex items-center gap-3 rounded-2xl p-2 hover:bg-slate-50">
                        <HazardIcon category={m.category} size="sm" />
                        <span className="min-w-0 flex-1 truncate font-bold text-slate-900 group-hover:text-brand-700">{m.title}</span>
                        <Icon name="checkCircle" className="size-5 text-emerald-600" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
          <Suggested modules={data.suggestedModules} />
        </>
      )}
    </div>
  )
}
