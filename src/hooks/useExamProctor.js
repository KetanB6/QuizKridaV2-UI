import { useEffect, useRef, useState } from 'react'
import { apiLeaveEvent } from '../api/client'

/**
 * Exam proctoring hook.
 *
 * Leave-count storage: sessionStorage keyed by quizId + email.
 * sessionStorage is per-tab, cleared when the tab closes — no fingerprinting.
 */
export default function useExamProctor({ quizId, email, onAutoSubmit, enabled = true }) {
  const leaveCountRef = useRef(0)
  const isModalOpenRef = useRef(false) // Prevents multiple triggers while warning is open
  const storageKey = `qk_leaves_${quizId}_${email}`

  // NEW: State to power our custom CSS warning modal
  const [warningData, setWarningData] = useState(null)

  // Load persisted count for this quiz+student on mount
  useEffect(() => {
    if (!enabled) return
    const stored = sessionStorage.getItem(storageKey)
    leaveCountRef.current = stored ? parseInt(stored, 10) : 0
  }, [enabled, storageKey])

  const persistCount = () => sessionStorage.setItem(storageKey, String(leaveCountRef.current))

  const sendEvent = (event) => {
    try {
      apiLeaveEvent({ quizId, email, event, leaveCount: leaveCountRef.current })
    } catch { /* fire-and-forget */ }
  }

  // Called by the "Return to Exam" button in the custom modal
  const resumeExam = async () => {
    setWarningData(null)
    
    // Slight delay to ensure DOM updates before resetting the lock
    setTimeout(() => {
      isModalOpenRef.current = false
    }, 300)

    try {
      const el = document.documentElement
      if (el.requestFullscreen) await el.requestFullscreen()
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
    } catch { /* ignore */ }
  }

  useEffect(() => {
    if (!enabled) return

    const handleLeave = () => {
      if (isModalOpenRef.current) return // Don't trigger if already warning
      isModalOpenRef.current = true

      leaveCountRef.current += 1
      persistCount()
      sendEvent('leave_confirmed')

      // 3rd violation: auto-submit immediately
      if (leaveCountRef.current >= 3) {
        sendEvent('auto_submit_triggered')
        onAutoSubmit?.({ reason: 'max_leaves' })
        isModalOpenRef.current = false
        return
      }

      // Show custom CSS modal instead of window.confirm
      const chancesLeft = 3 - leaveCountRef.current
      setWarningData({
        chancesLeft,
        isLastWarning: chancesLeft === 1
      })
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') handleLeave()
    }
    const onFullscreen = () => {
      if (!document.fullscreenElement && !isModalOpenRef.current) handleLeave()
    }
    const onBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue = 'Leaving will count as a violation and may submit your test.'
    }
    const onKeyDown = (e) => {
      // Block copy/paste/print/save
      if ((e.ctrlKey || e.metaKey) && ['c','a','p','s'].includes(e.key.toLowerCase())) {
        e.preventDefault()
      }
    }

    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('fullscreenchange', onFullscreen)
    window.addEventListener('beforeunload', onBeforeUnload)
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('fullscreenchange', onFullscreen)
      window.removeEventListener('beforeunload', onBeforeUnload)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [quizId, email, onAutoSubmit, enabled, storageKey])

  const requestFullscreen = async () => {
    try {
      const el = document.documentElement
      if (el.requestFullscreen) await el.requestFullscreen()
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
    } catch { /* user denied */ }
  }

  return { requestFullscreen, leaveCount: leaveCountRef, warningData, resumeExam }
}