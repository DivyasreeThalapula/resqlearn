import { Icon } from './Icon'

/**
 * The basic surface: white, rounded, a soft border and shadow.
 * `interactive` adds a gentle lift on hover (for cards that are links).
 */
export function Card({ as: Tag = 'div', className = '', padding = 'p-5 sm:p-6', interactive = false, children, ...props }) {
  return (
    <Tag
      className={`min-w-0 rounded-2xl border border-slate-200/80 bg-white shadow-sm ${padding} ${
        interactive ? 'transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </Tag>
  )
}

/** A card section heading with an optional icon and action on the right. */
export function CardHeader({ title, description, icon, iconTone = 'brand', action, id, as: Heading = 'h2' }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {icon && <IconTile name={icon} tone={iconTone} />}
        <div className="min-w-0">
          <Heading id={id} className="text-lg font-extrabold text-slate-900">
            {title}
          </Heading>
          {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

const TILE_TONES = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-100',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
  amber: 'bg-alert-50 text-alert-700 ring-alert-100',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  red: 'bg-red-50 text-red-700 ring-red-100',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
}

/** A small rounded square holding an icon, in one of the palette tones. */
export function IconTile({ name, tone = 'brand', size = 'md' }) {
  const box = size === 'lg' ? 'size-12 rounded-2xl' : size === 'sm' ? 'size-8 rounded-lg' : 'size-10 rounded-xl'
  const icon = size === 'lg' ? 'size-6' : size === 'sm' ? 'size-4' : 'size-5'
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ring-1 ring-inset ${box} ${TILE_TONES[tone] ?? TILE_TONES.brand}`}>
      <Icon name={name} className={icon} />
    </span>
  )
}
