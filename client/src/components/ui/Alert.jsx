import { Icon } from './Icon'

const STYLES = {
  error: { box: 'border-red-200 bg-red-50 text-red-800', icon: 'xCircle', iconColor: 'text-red-600' },
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-800', icon: 'checkCircle', iconColor: 'text-emerald-600' },
  info: { box: 'border-sky-200 bg-sky-50 text-sky-800', icon: 'info', iconColor: 'text-sky-600' },
  warning: { box: 'border-alert-200 bg-alert-50 text-alert-900', icon: 'alertTriangle', iconColor: 'text-alert-700' },
}

/** A message box with an icon. Errors are announced immediately (role="alert"). */
export function Alert({ variant = 'info', title, children, action, className = '' }) {
  const style = STYLES[variant] ?? STYLES.info
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`animate-fade-in flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${style.box} ${className}`}
    >
      <Icon name={style.icon} className={`mt-0.5 size-5 ${style.iconColor}`} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-extrabold">{title}</p>}
        <div className={title ? 'mt-0.5' : ''}>{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
