import { Link } from 'react-router-dom'
import { formatMinutes } from '../constants'
import { CategoryBadge, DifficultyBadge } from './LearningBadges'
import { ModuleThumbnail } from './ModuleThumbnail'
import { ProgressBar } from './ProgressBar'

/** A module in the learner catalog. `progress` is the learner's percentage, if they started it. */
export function ModuleCard({ module, progress }) {
  return (
    <article className="relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <ModuleThumbnail module={module} />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap gap-2">
          <CategoryBadge category={module.category} />
          <DifficultyBadge difficulty={module.difficulty} />
        </div>
        <h3 className="mt-3 text-lg leading-snug font-semibold text-slate-900">
          <Link to={`/learn/${module.id}`} className="after:absolute after:inset-0 hover:text-brand-700 focus:outline-none">
            <span className="relative">{module.title}</span>
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-slate-600">{module.description}</p>
        <p className="mt-3 text-xs text-slate-500">
          {formatMinutes(module.estimatedDuration)} · {module.lessonCount} {module.lessonCount === 1 ? 'lesson' : 'lessons'}
        </p>
        {progress !== undefined && (
          <div className="mt-4">
            <ProgressBar value={progress} />
          </div>
        )}
      </div>
    </article>
  )
}
