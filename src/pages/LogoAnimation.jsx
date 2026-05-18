import { useEffect, useState } from 'react'

/**
 * LogoAnimation — animated QuizKrida wordmark loader.
 *
 * Usage:
 *   <LogoAnimation onDone={() => setReady(true)} />
 *
 * Props:
 *   onDone   — called after the full animation completes (optional)
 *   size     — 'sm' | 'md' (default) | 'lg'
 */

const WORD   = 'QuizKrida'
const QUIZ   = [0, 1, 2, 3]   // indices of "Quiz"
const KRIDA  = [4, 5, 6, 7, 8] // indices of "Krida"

const SIZES = {
  sm: { letter: '2rem',   sub: '0.6rem',  dot: 5,  gap: 12 },
  md: { letter: '3.2rem', sub: '0.72rem', dot: 6,  gap: 16 },
  lg: { letter: '4.5rem', sub: '0.9rem',  dot: 8,  gap: 20 },
}

export default function LogoAnimation({ onDone, size = 'md' }) {
  const [lettersIn, setLettersIn]   = useState([])  // indices visible
  const [subIn,     setSubIn]       = useState(false)
  const [dotsIn,    setDotsIn]      = useState(false)
  const [done,      setDone]        = useState(false)

  const sz = SIZES[size] || SIZES.md

  useEffect(() => {
    const timers = []

    // Stagger each letter: 80ms apart, starting at 100ms
    WORD.split('').forEach((_, i) => {
      timers.push(setTimeout(() => {
        setLettersIn(prev => [...prev, i])
      }, 100 + i * 75))
    })

    // Subtitle fades in after last letter
    const subDelay = 100 + WORD.length * 75 + 120
    timers.push(setTimeout(() => setSubIn(true), subDelay))

    // Loading dots appear
    timers.push(setTimeout(() => setDotsIn(true), subDelay + 150))

    // Signal done
    timers.push(setTimeout(() => {
      setDone(true)
      onDone?.()
    }, subDelay + 500))

    return () => timers.forEach(clearTimeout)
  }, [])

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: sz.gap,
    }}>

      {/* ── Wordmark ── */}
      <div style={{
        display: 'flex',
        alignItems: 'baseline',
        lineHeight: 1,
        letterSpacing: '-0.02em',
      }}>
        {WORD.split('').map((char, i) => {
          const isKrida   = KRIDA.includes(i)
          const isVisible = lettersIn.includes(i)

          return (
            <span
              key={i}
              style={{
                fontFamily: 'var(--font-display, "DM Serif Display", Georgia, serif)',
                fontSize: sz.letter,
                fontWeight: 900,
                color: isKrida ? 'var(--accent, #6366f1)' : 'var(--text, #0f172a)',
                display: 'inline-block',
                opacity:   isVisible ? 1 : 0,
                transform: isVisible
                  ? 'translateY(0) scale(1)'
                  : 'translateY(28px) scale(0.6)',
                transition: isVisible
                  ? 'opacity 0.4s ease, transform 0.5s cubic-bezier(0.34,1.45,0.64,1)'
                  : 'none',
              }}
            >
              {char}
            </span>
          )
        })}
      </div>

      {/* ── Subtitle ── */}
      <div style={{
        fontSize:      sz.sub,
        fontWeight:    700,
        letterSpacing: '0.14em',
        textTransform: 'uppercase',
        color:         'var(--accent, #6366f1)',
        opacity:       subIn ? 1 : 0,
        transform:     subIn ? 'translateY(0)' : 'translateY(6px)',
        transition:    'opacity 0.5s ease, transform 0.5s ease',
      }}>
      </div>

      {/* ── Loading dots ── */}
      <div style={{
        display:    'flex',
        gap:        sz.dot + 2,
        opacity:    dotsIn ? 1 : 0,
        transition: 'opacity 0.4s ease',
      }}>
        {[0, 1, 2].map(i => (
          <span
            key={i}
            style={{
              width:           sz.dot,
              height:          sz.dot,
              borderRadius:    '50%',
              background:      i === 1 ? 'var(--accent, #6366f1)' : 'var(--accent, #6366f1)',
              opacity:         0.4,
              display:         'inline-block',
              animation:       `qkDotBounce 1.2s ease-in-out ${i * 0.18}s infinite`,
            }}
          />
        ))}
      </div>

      <style>{`
        @keyframes qkDotBounce {
          0%, 80%, 100% { transform: scale(1);   opacity: 0.4; }
          40%            { transform: scale(1.5); opacity: 1;   }
        }
      `}</style>
    </div>
  )
}
