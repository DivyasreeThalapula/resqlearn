import { useState } from 'react'
import { Icon } from '../../../components/ui/Icon'
import { hazardStyle } from '../constants'

/** The module's image, or a calm illustrated placeholder in its hazard's colours. */
export function ModuleThumbnail({ module, className = 'h-36' }) {
  const [failed, setFailed] = useState(false)

  if (module.thumbnailUrl && !failed) {
    return (
      <img
        src={module.thumbnailUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full object-cover ${className}`}
      />
    )
  }
  const { iconName, colors } = hazardStyle(module.category)
  return (
    <div className={`relative w-full overflow-hidden ${colors.soft} ${className}`} aria-hidden="true">
      <span className={`absolute -top-8 -right-6 size-28 rounded-full ${colors.deco}`} />
      <span className={`absolute -bottom-10 -left-8 size-24 rounded-full ${colors.deco} opacity-70`} />
      <span className="absolute top-5 left-1/3 size-2 rounded-full bg-white/80" />
      <span className="absolute right-1/4 bottom-6 size-1.5 rounded-full bg-white/80" />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className={`flex size-16 items-center justify-center rounded-2xl bg-white shadow-sm ${colors.icon}`}>
          <Icon name={iconName} className="size-8" strokeWidth={1.8} />
        </span>
      </span>
    </div>
  )
}
