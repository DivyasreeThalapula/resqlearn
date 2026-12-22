/** Button styles, shared by Button, ButtonLink and plain links/anchors that should look like a button. */

const VARIANTS = {
  primary:
    'bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:bg-brand-800 disabled:bg-brand-600/55 disabled:shadow-none',
  secondary:
    'bg-white text-slate-800 shadow-xs ring-1 ring-inset ring-slate-300 hover:bg-slate-50 hover:ring-slate-400 active:bg-slate-100 disabled:text-slate-400 disabled:ring-slate-200',
  soft: 'bg-brand-50 text-brand-800 hover:bg-brand-100 active:bg-brand-200 disabled:opacity-60',
  accent:
    'bg-alert-400 text-alert-900 shadow-sm hover:bg-alert-300 active:bg-alert-500 disabled:opacity-60',
  ghost: 'text-slate-700 hover:bg-slate-100 active:bg-slate-200 disabled:text-slate-400',
  danger: 'bg-red-600 text-white shadow-sm hover:bg-red-700 active:bg-red-800 disabled:bg-red-600/55',
}

const SIZES = {
  sm: 'min-h-9 gap-1.5 rounded-lg px-3 text-sm',
  md: 'min-h-11 gap-2 rounded-xl px-4 text-sm',
  lg: 'min-h-12 gap-2.5 rounded-xl px-6 text-base',
}

/** The classes of a button, for links and other elements that should look like one. */
export const buttonClasses = ({ variant = 'primary', size = 'md', className = '' } = {}) =>
  `inline-flex items-center justify-center font-bold whitespace-nowrap transition-all duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed ${VARIANTS[variant] ?? VARIANTS.primary} ${SIZES[size] ?? SIZES.md} ${className}`
