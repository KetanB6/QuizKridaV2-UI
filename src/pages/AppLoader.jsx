import LogoAnimation from './LogoAnimation'

/**
 * AppLoader — full-screen splash shown while app initialises.
 *
 * Usage in main.jsx or App.jsx:
 *   const [ready, setReady] = useState(false)
 *   if (!ready) return <AppLoader onDone={() => setReady(true)} />
 */
export default function AppLoader({ onDone }) {
  return (
    <div style={{
      position:       'fixed',
      inset:          0,
      display:        'flex',
      alignItems:     'center',
      justifyContent: 'center',
      background:     'var(--bg, #ffffff)',
      zIndex:         9999,
    }}>
      <LogoAnimation onDone={onDone} size="lg" />
    </div>
  )
}
