import { useState } from 'react'
import { CATEGORY_BY_VALUE } from '../constants'

/** The module's image, or a calm category placeholder if there is none or it fails to load. */
export function ModuleThumbnail({ module, className = 'h-36' }) {
  const [failed, setFailed] = useState(false)
  const icon = CATEGORY_BY_VALUE[module.category]?.icon ?? '📘'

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
  return (
    <div className={`flex w-full items-center justify-center bg-gradient-to-br from-brand-50 to-alert-50 ${className}`} aria-hidden="true">
      <span className="text-5xl">{icon}</span>
    </div>
  )
}
