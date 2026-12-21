import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiClient } from '../services/apiClient'

const STATUS_LABEL = {
  done: 'Done',
  overdue: 'Overdue',
  due_soon: 'Due soon',
  assigned: 'Assigned',
}

export function LearnerHomePage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    apiClient
      .get('/learner/home')
      .then((r) => active && setData(r.data.data))
      .catch((err) => active && setError(err.message))
    return () => {
      active = false
    }
  }, [])

  if (error) return <p className="text-sm text-red-600">{error}</p>
  if (!data) return <p className="text-sm text-slate-500">Loading your home…</p>

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold text-slate-900">Learner Home</h1>
        {data.isPublicLearner && (
          <p className="mt-1 text-sm text-slate-600">
            Public learner mode — explore global modules, quizzes, and simulations anytime.
          </p>
        )}
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Continue where you left off</h2>
          {data.continueLearning.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No in-progress modules yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.continueLearning.map((m) => (
                <li key={m.moduleId} className="flex justify-between text-sm">
                  <Link className="font-medium text-brand-700 hover:underline" to={`/learn/${m.moduleId}`}>
                    {m.title}
                  </Link>
                  <span>{m.completionPercentage}%</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Assigned work</h2>
          {data.assignments.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No class assignments yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.assignments.map((a) => (
                <li key={a._id} className="flex items-center justify-between text-sm">
                  <span>{a.className} · {a.contentType}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium">
                    {STATUS_LABEL[a.status] ?? a.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Recent quiz results</h2>
          {data.recentQuizzes.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No submitted quizzes yet.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {data.recentQuizzes.map((q) => (
                <li key={q.attemptId} className="flex justify-between">
                  <span>{q.quizTitle}</span>
                  <span>{q.percentage}% {q.passed ? '(Passed)' : ''}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Recent simulation results</h2>
          {data.recentSimulations.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No simulation runs yet.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {data.recentSimulations.map((s) => (
                <li key={s.runId} className="flex justify-between">
                  <span>{s.simulationTitle}</span>
                  <span>{s.pointsEarned}/{s.maxPoints} ({s.status})</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Completed modules</h2>
          {data.completedModules.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Complete a module to earn hazard badges.</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm">
              {data.completedModules.map((m) => (
                <li key={m.moduleId}>{m.title}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Suggested modules</h2>
          {data.suggestedModules.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">You have started all available modules.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {data.suggestedModules.map((m) => (
                <li key={m.moduleId}>
                  <Link className="text-brand-700 hover:underline" to={`/learn/${m.moduleId}`}>
                    {m.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Hazard badges</h2>
          <Link className="text-sm font-medium text-brand-700 hover:underline" to="/certificates">
            View certificates
          </Link>
        </div>
        {data.badges.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No badges earned yet.</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {data.badges.map((b) => (
              <span key={b.hazard} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">
                {b.hazard} ({b.completedModules})
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
