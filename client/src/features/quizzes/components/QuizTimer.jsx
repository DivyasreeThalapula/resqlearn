import { useEffect, useRef, useState } from 'react'
import { LiveRegion } from '../../../components/ui/LiveRegion'
import { formatCountdown } from '../constants'

const MILESTONES_SEC = [300, 120, 60, 30]

/**
 * Countdown to `expiresAt`, corrected for the difference between this device's
 * clock and the server's (`serverNow`). Display only: the server enforces the
 * limit. Calls `onExpire` once when it reaches zero.
 */
export function QuizTimer({ expiresAt, serverNow, onExpire }) {
  const [offset] = useState(() => new Date(serverNow).getTime() - Date.now())
  const [now, setNow] = useState(() => Date.now())
  const [announcement, setAnnouncement] = useState('')
  const fired = useRef(false)
  const lastExpiresAt = useRef(expiresAt)
  const announcedMilestones = useRef(new Set())
  const justExtended = useRef(false)

  const expiresMs = new Date(expiresAt).getTime()
  const remaining = expiresMs - (now + offset)
  const remainingSec = Math.max(0, Math.floor(remaining / 1000))

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (lastExpiresAt.current !== expiresAt) {
      const prevMs = new Date(lastExpiresAt.current).getTime()
      lastExpiresAt.current = expiresAt
      fired.current = false
      announcedMilestones.current.clear()
      if (expiresMs > prevMs) {
        const addedMinutes = Math.round((expiresMs - prevMs) / 60_000)
        justExtended.current = true
        setAnnouncement(
          addedMinutes > 0
            ? `Extra time granted: ${addedMinutes} ${addedMinutes === 1 ? 'minute' : 'minutes'} added.`
            : 'Quiz deadline updated.'
        )
      }
    }
  }, [expiresAt, expiresMs])

  useEffect(() => {
    if (remaining <= 0 && !fired.current) {
      fired.current = true
      onExpire()
    }
  }, [remaining, onExpire])

  useEffect(() => {
    if (justExtended.current) {
      justExtended.current = false
      return
    }
    for (const milestone of MILESTONES_SEC) {
      if (remainingSec <= milestone && !announcedMilestones.current.has(milestone)) {
        announcedMilestones.current.add(milestone)
        setAnnouncement(`${formatCountdown(milestone * 1000)} remaining.`)
        break
      }
    }
  }, [remainingSec])

  const urgent = remaining < 60_000
  return (
    <>
      <div
        className={`rounded-lg px-3 py-1.5 font-mono text-lg font-semibold tabular-nums ${urgent ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-800'}`}
        role="timer"
        aria-live="off"
        aria-label={`Time left ${formatCountdown(remaining)}`}
      >
        {formatCountdown(remaining)}
      </div>
      <LiveRegion message={announcement} politeness="polite" />
    </>
  )
}
