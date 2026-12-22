import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { preparednessApi } from '../api/preparednessApi'
import { useApiData } from '../../../hooks/useApiData'

export function PreparednessDashboardWidget() {
  const loadFollowUps = useCallback((signal) => preparednessApi.openFollowUps(signal), [])
  const loadAssessments = useCallback((signal) => preparednessApi.listAssessments(signal), [])
  const { data: followUps } = useApiData(loadFollowUps)
  const { data: assessments } = useApiData(loadAssessments)
  const latest = assessments?.[0]

  return (
    <section className="grid gap-4 md:grid-cols-2" aria-label="Preparedness summary">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Open Drill Follow-up Actions</h2>
          <Link to="/preparedness/drills" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
            View drills
          </Link>
        </div>
        <p className="mt-2 text-3xl font-bold text-slate-900">{followUps?.length ?? 0}</p>
        {followUps?.slice(0, 3).map((item) => (
          <p key={item.actionId} className="mt-1.5 text-sm text-slate-700">
            {item.title} · <span className="text-slate-500">{item.owner}</span>
          </p>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Safety Checklist Progress</h2>
          <Link to="/preparedness/checklist" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
            Open checklist
          </Link>
        </div>
        <p className="mt-2 text-3xl font-bold text-slate-900">
          {latest?.progress ? `${latest.progress.percentage}%` : '—'}
        </p>
        <p className="mt-1 text-sm text-slate-600">
          {latest?.progress
            ? `${latest.progress.done} of ${latest.progress.total} items done`
            : 'No checklist assessment started yet.'}
        </p>
      </div>
    </section>
  )
}
