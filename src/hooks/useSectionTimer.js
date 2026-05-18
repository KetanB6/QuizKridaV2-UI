import { useEffect, useRef, useState } from 'react'

/**
 * Robust countdown timer.
 * Uses setInterval (not chained setTimeout) so there's no stale-closure
 * issue between the "reset remaining" effect and the "tick" effect.
 *
 * @param {number}   seconds  - Total seconds (0 = no timer)
 * @param {Function} onExpire - Called once when countdown reaches 0
 * @param {boolean}  stopped  - Freeze/stop the timer externally
 */
export default function useSectionTimer(seconds, onExpire, stopped = false) {
  const [remaining, setRemaining] = useState(seconds)
  const onExpireRef = useRef(onExpire)
  const firedRef    = useRef(false)

  onExpireRef.current = onExpire

  // When seconds changes (new section), reset everything
  useEffect(() => {
    setRemaining(seconds)
    firedRef.current = false
  }, [seconds])

  // Interval-based tick — immune to stale remaining values
  useEffect(() => {
    if (stopped || seconds === 0) return   // nothing to do

    const id = setInterval(() => {
      setRemaining(prev => {
        if (prev <= 1) {
          clearInterval(id)
          if (!firedRef.current) {
            firedRef.current = true
            // defer so we don't setState inside setState
            setTimeout(() => onExpireRef.current?.(), 0)
          }
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(id)
  // Re-run only when seconds changes (new section) or stopped changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds, stopped])

  const fmt = (s) => {
    const m   = Math.floor(s / 60)
    const sec = s % 60
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  }

  return {
    remaining,
    formatted: fmt(Math.max(0, remaining)),
    expired:   remaining <= 0 && seconds > 0,
  }
}
