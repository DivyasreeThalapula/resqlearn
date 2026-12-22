export function LiveRegion({ message, politeness = 'polite', assertive = false, className = 'sr-only' }) {
  return (
    <div
      role={assertive ? 'alert' : 'status'}
      aria-live={assertive ? 'assertive' : politeness}
      aria-atomic="true"
      className={className}
    >
      {message || ''}
    </div>
  )
}
