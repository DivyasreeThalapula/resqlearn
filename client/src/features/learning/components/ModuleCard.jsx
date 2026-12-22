import { Link } from 'react-router-dom'
import { Icon } from '../../../components/ui/Icon'
import { formatMinutes } from '../constants'
import { CategoryBadge, DifficultyBadge } from './LearningBadges'
import { ModuleThumbnail } from './ModuleThumbnail'
import { ProgressBar } from './ProgressBar'

/** A module in the learner catalog. `progress` is the learner's percentage, if they started it. */
export function ModuleCard({ module, progress }) {
  const started = progress !== undefined && progress > 0
  const done = progress === 100
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-within:ring-2 focus-within:ring-brand-500">
      <div className="relative">
        <ModuleThumbnail module={module} />
        {(started || done) && (
          <span
            className={`absolute top-3 left-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold shadow-sm ${
              done ? 'bg-emerald-600 text-white' : 'bg-white text-brand-800'
            }`}
          >
            <Icon name={done ? 'checkCircle' : 'play'} className="size-3.5" />
            {done ? 'Completed' : 'In progress'}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap gap-2">
          <CategoryBadge category={module.category} />
          <DifficultyBadge difficulty={module.difficulty} />
        </div>
        <h3 className="mt-3 text-lg leading-snug font-extrabold text-slate-900">
          <Link to={`/learn/${module.id}`} className="after:absolute after:inset-0 group-hover:text-brand-700 focus:outline-none">
            <span className="relative">{module.title}</span>
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{module.description}</p>
        <div className="mt-auto pt-4">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Icon name="clock" className="size-3.5" />
              {formatMinutes(module.estimatedDuration)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Icon name="list" className="size-3.5" />
              {module.lessonCount} {module.lessonCount === 1 ? 'lesson' : 'lessons'}
            </span>
          </p>
          {progress !== undefined && (
            <div className="mt-3">
              <ProgressBar value={progress} size="sm" />
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
