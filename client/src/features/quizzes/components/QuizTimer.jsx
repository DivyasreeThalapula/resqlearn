import { useEffect, useRef, useState } from 'react'
import { formatCountdown } from '../constants'

/**
 * Countdown to `expiresAt`, corrected for the difference between this device's
 * clock and the server's (`serverNow`). Display only: the server enforces the
 * limit. Calls `onExpire` once when it reaches zero.
 */
export function QuizTimer({ expiresAt, serverNow, onExpire }) {
  const [offset] = useState(() => new Date(serverNow).getTime() - Date.now())
  const [now, setNow] = useState(() => Date.now())
  const fired = useRef(false)
  const remaining = new Date(expiresAt).getTime() - (now + offset)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (remaining <= 0 && !fired.current) {
      fired.current = true
      onExpire()
    }
  }, [remaining, onExpire])

  const urgent = remaining < 60_000
  return (
    <div
      className={`rounded-lg px-3 py-1.5 font-mono text-lg font-semibold tabular-nums ${urgent ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-800'}`}
      role="timer"
      aria-live={urgent ? 'polite' : 'off'}
      aria-label={`Time left ${formatCountdown(remaining)}`}
    >
      {formatCountdown(remaining)}
    </div>
  )
}
