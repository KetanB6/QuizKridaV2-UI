import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import AttendTestModal from '../components/AttendTestModal'
import Footer from './Footer'

const FEATURES = [
  { icon: '⚡', title: 'Instant Results',    desc: 'Get your score immediately after submission when enabled by the instructor.' },
  { icon: '🔒', title: 'Secure Testing',     desc: 'Anti-cheating fullscreen mode with tab-switch detection keeps exams fair.' },
  { icon: '📱', title: 'Any Device',         desc: 'Take tests on mobile, tablet, or desktop — the UI adapts to your screen.' },
  { icon: '🏆', title: 'Premium Exams',      desc: 'Authenticated premium members get access to exclusive test series.' },
  { icon: '📊', title: 'Staff Dashboard',    desc: 'Create, manage, and analyze tests from a powerful staff interface.' },
  { icon: '🤖', title: 'AI Questions',       desc: 'Staff can generate questions instantly using AI for any topic.' },
]

const HOW_STEPS = [
  { n: '1', label: 'Enter Quiz ID',  text: 'Your instructor shares a unique Quiz ID for the test.' },
  { n: '2', label: 'Verify Email',   text: 'Enter your college email to validate your identity.' },
  { n: '3', label: 'Attend Test',    text: 'Answer questions section-by-section within the timer.' },
  { n: '4', label: 'Get Result',     text: 'Submit and receive instant feedback or await results.' },
]

export default function Landing() {
  const [showAttend,   setShowAttend]   = useState(false)
  const [joinQuizId,   setJoinQuizId]   = useState('')
  const navigate     = useNavigate()
  const [searchParams] = useSearchParams()

  // Auto-open attend modal if ?join=QUIZID is in the URL
  useEffect(() => {
    const join = searchParams.get('join')
    if (join) {
      setJoinQuizId(join)
      setShowAttend(true)
    }
  }, [searchParams])

  return (
    <div>
      <Header />

      <main>
        {/* ── Hero ── */}
        <section className="hero">
          <div className="container">
            <div className="hero-tag">🎓 College Assessment Platform</div>
            <h1>Smart Online Assessment<br /><em>for Modern College</em></h1>
            <p className="hero-subtitle">
              QuizKrida enables secure and efficient online examinations. Create tests, manage questions, 
              and conduct section-based assessments with ease. Students can join instantly using a Quiz ID and email — no account required.
            </p>
            <div className="hero-actions">
              <button className="btn btn-primary btn-lg" onClick={() => setShowAttend(true)}>
                📝 Attend Test
              </button>
              <button className="btn btn-ghost btn-lg" onClick={() => navigate('/login')}>
                User Login →
              </button>
            </div>
          </div>
        </section>

        {/* ── Features ── */}
        <section className="features-section">
          <div className="container">
            <h2 className="section-heading">Everything you need for digital exams</h2>
            <div className="features-grid">
              {FEATURES.map(f => (
                <div key={f.title} className="feature-card">
                  <div className="feature-icon">{f.icon}</div>
                  <div className="feature-title">{f.title}</div>
                  <div className="feature-desc">{f.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── How it works ── */}
        <section className="how-section">
          <div className="container">
            <h2 className="section-heading text-center">How It Works</h2>
            <p className="section-subheading text-center text-muted">
              Attending a test takes under a minute — no downloads, no installs.
            </p>
            <div className="how-steps">
              {HOW_STEPS.map(s => (
                <div key={s.n} className="how-step">
                  <div className="how-number">{s.n}</div>
                  <div className="font-semibold">{s.label}</div>
                  <div className="how-text">{s.text}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── CTA ── */}
        <section className="cta-section">
          <div className="container-sm" style={{ textAlign: 'center' }}>
            <h2 style={{ marginBottom: '0.75rem' }}>Ready to Begin?</h2>
            <p className="text-muted" style={{ marginBottom: '1.75rem' }}>
              Enter your Quiz ID and email to start your examination.
            </p>
            <button className="btn btn-primary btn-lg" onClick={() => setShowAttend(true)}>
              📝 Attend Test Now
            </button>
          </div>
        </section>
      </main>
 <Footer /> 

      <AttendTestModal open={showAttend} onClose={() => { setShowAttend(false); setJoinQuizId('') }} initialQuizId={joinQuizId} />
    </div>
  )
}