import { useState, useCallback, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { apiGetSection, apiSubmitQuiz, getErrorMessage } from '../api/client'
import useSectionTimer from '../hooks/useSectionTimer'
import useExamProctor from '../hooks/useExamProctor'

export const FILE_BASE = import.meta.env.VITE_FILE_BASE || `http://${window.location.hostname}:8080`

function resolveImage(path) {
  if (!path) return null
  if (path.startsWith('http')) return path
  const clean = path.replace(/^\/+/, '')
  return `${FILE_BASE}/${clean}`
}

function questionKey(q, fallbackIdx) {
  const n = q?.qno
  if (n !== null && n !== undefined && !Number.isNaN(Number(n))) {
    return String(Number(n))
  }
  return `sec_${q?.sectionNumber ?? 0}_idx_${fallbackIdx}`
}

function buildAnswersPayload(allAnswers) {
  const out = {}
  Object.entries(allAnswers).forEach(([key, val]) => {
    if (/^\d+$/.test(key)) {
      out[Number(key)] = Number(val)
    }
  })
  return out
}

function parseScore(raw) {
  if (raw === null || raw === undefined) return null
  if (Array.isArray(raw)) {
    if (raw.length === 0) return null
    const first = raw[0]
    if (typeof first === 'number') {
      return { score: first, outOf: raw[1] ?? null }
    }
    return {
      score: first?.score ?? first?.marks  ?? first?.obtained ?? null,
      outOf: first?.outOf ?? first?.total  ?? first?.maxMarks ?? null,
    }
  }
  if (typeof raw === 'number') return { score: raw, outOf: null }
  if (typeof raw === 'object') {
    if (Array.isArray(raw.score)) return parseScore(raw.score)
    return {
      score: raw.score ?? raw.marks  ?? raw.obtained ?? null,
      outOf: raw.outOf ?? raw.total  ?? raw.maxMarks ?? null,
    }
  }
  return null
}

export default function PlayPage() {
  const { state } = useLocation()
  const navigate  = useNavigate()

  const [phase,          setPhase]         = useState('instructions')
  const [currentSection, setCurrentSection] = useState(1)
  const [questions,      setQuestions]      = useState([])
  const [allAnswers,     setAllAnswers]     = useState({})
  const [sectionLocked,  setSectionLocked]  = useState(false)
  const [timerSeconds,   setTimerSeconds]   = useState(0)
  const [timerStopped,   setTimerStopped]   = useState(true)
  const [loading,        setLoading]        = useState(false)
  const [submitting,     setSubmitting]     = useState(false)
  const [scoreData,      setScoreData]      = useState(null)
  const [noMoreSections, setNoMoreSections] = useState(false)
  const autoSubmittedRef = useRef(false)

  const { quizId, email, quiz, premium, studentInfo } = state || {}
  
  //ketan
  // This runs the moment the page loads
  if (studentInfo && Number(studentInfo.rollNo) < 0) {
    return (
      <div style={{display:'flex', height:'100vh', alignItems:'center', justifyContent:'center', textAlign:'center', padding:'2rem'}}>
        <div className="card">
           <h1 style={{fontSize:'4rem'}}>🚫</h1>
           <h2>Invalid Roll Number</h2>
           <p>Your roll number ({studentInfo.rollNo}) cannot be negative.</p>
           <button className="btn btn-primary" onClick={() => navigate(-1)}>Go Back & Fix It</button>
        </div>
      </div>
    );
  }

  useCallback(() => {
    if (phase !== 'playing') return
    const blockMenu  = (e) => e.preventDefault()
    const blockKeys  = (e) => {
      if (
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && ['i','j','c','k'].includes(e.key.toLowerCase())) ||
        (e.ctrlKey && e.key.toLowerCase() === 'u')
      ) {
        e.preventDefault()
        toast('DevTools are disabled during the exam.', { icon: '🔒' })
      }
    }
    document.addEventListener('contextmenu', blockMenu)
    document.addEventListener('keydown',     blockKeys)
    return () => {
      document.removeEventListener('contextmenu', blockMenu)
      document.removeEventListener('keydown',     blockKeys)
    }
  }, [phase])

  const fetchSection = useCallback(async (sectionNum) => {
    setLoading(true)
    setTimerStopped(true)
    setTimerSeconds(0)
    setSectionLocked(false)
    try {
      const res = await apiGetSection(quizId, sectionNum)
      const qs  = res.data
      if (!qs || qs.length === 0) {
        setNoMoreSections(true)
        setQuestions([])
      } else {
        setNoMoreSections(false)
        setQuestions(qs)
        const secs = Number(qs[0]?.sectionWindow ?? 0) * 60
        if (secs > 0) {
          setTimerSeconds(secs)
          setTimerStopped(false)
        }
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [quizId])

  const handleSectionExpire = useCallback(() => {
    setTimerStopped(true)
    setSectionLocked(true)
    toast('⏰ Time up — you may move to the next section.', { icon: '⏰' })
  }, [])

  const { remaining, formatted } = useSectionTimer(timerSeconds, handleSectionExpire, timerStopped)

  const submitTest = useCallback(async (reason = 'manual') => {
    if (autoSubmittedRef.current) return
    autoSubmittedRef.current = true
    setTimerStopped(true)
    setSubmitting(true)
    try {
      const payload = {
        quizId:       Number(quizId),
        firstName:    studentInfo?.firstName    || '',
        middleName:   studentInfo?.middleName   || '',
        lastName:     studentInfo?.lastName     || '',
        email,
        studentClass: studentInfo?.studentClass || '',
        division:     studentInfo?.division     || '',
        rollNo:       studentInfo?.rollNo != null ? Number(studentInfo.rollNo) : 0,
        premium:      !!premium,
        answers:      buildAnswersPayload(allAnswers),
      }
      const res = await apiSubmitQuiz(payload)

      // Clear the proctoring strike counter for this specific user and quiz
      sessionStorage.removeItem(`qk_leaves_${quizId}_${email}`);

      const parsed = quiz?.showInstantScore ? parseScore(res.data) : null
      setScoreData(parsed)
      setPhase('submitted')
      if (reason !== 'manual') toast('Test auto-submitted.', { icon: '📤' })
    } catch (err) {
      toast.error('Submit failed: ' + getErrorMessage(err))
      autoSubmittedRef.current = false
      setTimerStopped(false)
    } finally {
      setSubmitting(false)
    }
  }, [quizId, email, premium, studentInfo, allAnswers])

  // EXTRACTED new modal data from hook
  const { requestFullscreen, warningData, resumeExam } = useExamProctor({
    quizId, email,
    enabled: phase === 'playing',
    onAutoSubmit: ({ reason, thrownOut } = {}) => {
      if (thrownOut || reason === 'max_leaves') {
        toast.error('Max tab switches reached. Test auto-submitted.')
        submitTest('auto')
      }
    },
  })

  const startTest = async () => {
    await requestFullscreen()
    setPhase('playing')

    const blockMenu = (e) => e.preventDefault()
    const blockKeys = (e) => {
      if (
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && ['i','j','c','k'].includes(e.key.toLowerCase())) ||
        (e.ctrlKey && e.key.toLowerCase() === 'u')
      ) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    document.addEventListener('contextmenu', blockMenu)
    document.addEventListener('keydown', blockKeys, true)
    window.addEventListener('beforeunload', () => {
      document.removeEventListener('contextmenu', blockMenu)
      document.removeEventListener('keydown', blockKeys, true)
    }, { once: true })

    await fetchSection(1)
  }

  const handleAnswer = (q, fallbackIdx, optIdx) => {
    if (sectionLocked) return
    setAllAnswers(prev => ({ ...prev, [questionKey(q, fallbackIdx)]: optIdx }))
  }

  const handleNextSection = async () => {
    setTimerStopped(true)
    const next = currentSection + 1
    setCurrentSection(next)
    await fetchSection(next)
  }

  const answeredInSection   = questions.filter((q, i) => allAnswers[questionKey(q, i)] !== undefined).length
  const allAnsweredInSection = questions.length > 0 && answeredInSection === questions.length
  const canSubmit            = allAnsweredInSection || sectionLocked || noMoreSections
  const canNext              = (allAnsweredInSection || sectionLocked) && !noMoreSections
  const timerWarn            = timerSeconds > 0 && remaining > 0 && remaining <= timerSeconds * 0.3

  if (!state) return null

  if (phase === 'instructions') {
    return (
      <div style={{minHeight:'100vh',display:'flex',alignItems:'center',
          justifyContent:'center',background:'var(--bg)',padding:'1rem'}}>
        <div className="card card-lg" style={{maxWidth:560,width:'100%',textAlign:'center'}}>
          <div style={{fontSize:'2.5rem',marginBottom:'1rem'}}>📋</div>
          <h2 style={{marginBottom:'0.35rem'}}>{quiz?.quizTitle || 'Test'}</h2>
          <p className="text-muted mb-3">By {quiz?.author}</p>
          <div className="alert alert-warning mb-3" style={{textAlign:'left'}}>
            <strong>Rules &amp; Anti-Cheating Policy</strong>
            <ul style={{marginTop:'0.5rem',paddingLeft:'1.2rem',fontSize:'0.85rem',
                display:'flex',flexDirection:'column',gap:'0.3rem'}}>
              <li>Test runs in <strong>fullscreen</strong> — you must allow it.</li>
              <li>Switching tabs or minimizing triggers a warning dialog.</li>
              <li>After <strong>3 confirmed exits</strong>, your test is auto-submitted.</li>
              <li>Text selection, copy, right-click and DevTools are disabled.</li>
              <li>Each section has its own countdown timer — it locks when expired.</li>
              <li>Answer all questions or wait for the timer before moving on.</li>
            </ul>
          </div>
          <div className="alert alert-info mb-3" style={{textAlign:'left',fontSize:'0.85rem'}}>
            A minimal device fingerprint is stored locally to count leave attempts for this
            exam only. No personal data is shared.
          </div>
          <button className="btn btn-primary btn-lg w-full" onClick={startTest}>
            🚀 Enter Fullscreen &amp; Start Test
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'submitted') {
    const pct   = scoreData?.outOf ? Math.round((scoreData.score / scoreData.outOf) * 100) : null
    const grade = pct == null ? null
      : pct >= 90 ? { label: 'Excellent!',    color: '#16a34a', emoji: '🏆' }
      : pct >= 75 ? { label: 'Great Work!',   color: '#2563eb', emoji: '🎉' }
      : pct >= 60 ? { label: 'Good Job!',     color: '#7c3aed', emoji: '👍' }
      : pct >= 40 ? { label: 'Keep Trying',   color: '#d97706', emoji: '💪' }
      :             { label: 'Keep Studying', color: '#dc2626', emoji: '📚' }

    return (
      <div style={{minHeight:'100vh',display:'flex',alignItems:'center',
          justifyContent:'center',background:'var(--bg)',padding:'1rem'}}>
        <div className="card card-lg" style={{maxWidth:500,width:'100%',textAlign:'center',padding:'2.5rem'}}>
          {scoreData && scoreData.score !== null ? (
            <>
              <div style={{fontSize:'3.5rem',marginBottom:'0.5rem'}}>{grade?.emoji || '✅'}</div>
              <div style={{position:'relative',width:160,height:160,margin:'0 auto 1.5rem'}}>
                <svg width="160" height="160" style={{transform:'rotate(-90deg)'}}>
                  <circle cx="80" cy="80" r="68" fill="none"
                    stroke="var(--border)" strokeWidth="12" />
                  {pct != null && (
                    <circle cx="80" cy="80" r="68" fill="none"
                      stroke={grade?.color || 'var(--accent)'} strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={`${2 * Math.PI * 68}`}
                      strokeDashoffset={`${2 * Math.PI * 68 * (1 - pct / 100)}`}
                      style={{transition:'stroke-dashoffset 1s ease'}}
                    />
                  )}
                </svg>
                <div style={{position:'absolute',inset:0,display:'flex',
                    flexDirection:'column',alignItems:'center',justifyContent:'center'}}>
                  <span style={{fontSize:'2.2rem',fontWeight:800,lineHeight:1,
                      color: grade?.color || 'var(--accent)'}}>
                    {scoreData.score}
                  </span>
                  {scoreData.outOf != null && (
                    <span style={{fontSize:'0.85rem',color:'var(--muted)',marginTop:'0.1rem'}}>
                      of {scoreData.outOf}
                    </span>
                  )}
                </div>
              </div>

              {grade && (
                <div style={{fontSize:'1.4rem',fontWeight:700,
                    color:grade.color,marginBottom:'0.5rem'}}>
                  {grade.label}
                </div>
              )}
              <h2 style={{marginBottom:'1rem'}}>Test Submitted!</h2>
              <div style={{display:'flex',justifyContent:'center',gap:'1.5rem',
                  padding:'1rem 0',borderTop:'1px solid var(--border)',
                  borderBottom:'1px solid var(--border)',marginBottom:'1.5rem',flexWrap:'wrap'}}>
                <div style={{textAlign:'center'}}>
                  <div style={{fontSize:'1.5rem',fontWeight:800,color:'var(--accent)'}}>{scoreData.score}</div>
                  <div style={{fontSize:'0.72rem',color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.05em'}}>Correct</div>
                </div>
                {scoreData.outOf != null && (
                  <>
                    <div style={{width:1,background:'var(--border)'}} />
                    <div style={{textAlign:'center'}}>
                      <div style={{fontSize:'1.5rem',fontWeight:800,color:'var(--danger)'}}>{scoreData.outOf - scoreData.score}</div>
                      <div style={{fontSize:'0.72rem',color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.05em'}}>Wrong</div>
                    </div>
                    <div style={{width:1,background:'var(--border)'}} />
                    <div style={{textAlign:'center'}}>
                      <div style={{fontSize:'1.5rem',fontWeight:800,color:grade?.color||'var(--accent)'}}>{pct}%</div>
                      <div style={{fontSize:'0.72rem',color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.05em'}}>Percentage</div>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <div style={{fontSize:'3rem',marginBottom:'1rem'}}>✅</div>
              <h2 style={{marginBottom:'0.5rem'}}>Test Submitted!</h2>
              <p className="text-muted" style={{marginBottom:'1.5rem'}}>
                Your responses have been recorded. Results will be shared by your instructor.
              </p>
            </>
          )}
          <button className="btn btn-primary w-full" onClick={() => navigate('/')}>
            Back to Home
          </button>
        </div>
      </div>
    )
  }

  const sectionName = questions[0]?.sectionName || `Section ${currentSection}`

  return (
    <div className="exam-screen">
      <div className="exam-header">
        <div className="exam-header-left">
          <div className="exam-quiz-title">{quiz?.quizTitle}</div>
          <div className="exam-section-name">
            {sectionName}&nbsp;·&nbsp;{questions.length} question{questions.length !== 1 ? 's' : ''}
          </div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:'1rem'}}>
          {timerSeconds > 0 && !timerStopped && !sectionLocked && (
            <div className={`section-timer ${!timerWarn ? 'ok' : ''}`}>
              ⏱ {formatted}
            </div>
          )}
          {sectionLocked && timerSeconds > 0 && (
            <span className="badge badge-red">⏰ Time's up</span>
          )}
          {canSubmit && (
            <button
              className="btn btn-danger btn-sm"
              onClick={() => submitTest('manual')}
              disabled={submitting}
            >
              {submitting
                ? <><span className="spinner spinner-sm" />&nbsp;Submitting…</>
                : '📤 Submit Test'}
            </button>
          )}
        </div>
      </div>

      <div className="exam-body">
        {loading ? (
          <div className="loading-screen" style={{height:'auto',padding:'3rem'}}>
            <div className="spinner" />
            <p className="text-muted">Loading section…</p>
          </div>
        ) : noMoreSections ? (
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', padding: '3rem 1rem', textAlign: 'center',
          }}>
            <div style={{
              width: 90, height: 90, borderRadius: '50%',
              background: 'linear-gradient(135deg, #16a34a 0%, #22c55e 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '2.5rem', marginBottom: '1.5rem',
              boxShadow: '0 8px 32px rgba(22,163,74,0.3)',
              animation: 'popIn 0.4s cubic-bezier(0.175,0.885,0.32,1.275)',
            }}>✅</div>
            <h2 style={{ marginBottom: '0.5rem', fontSize: '1.6rem' }}>All Sections Attempted!</h2>
            <p className="text-muted" style={{ maxWidth: 380, marginBottom: '2rem', lineHeight: 1.6 }}>
              You have completed all sections of this test. Review your answers
              and press <strong>Submit Test</strong> when you are ready.
            </p>
            <div style={{
              display: 'flex', gap: '2rem', padding: '1.25rem 2rem',
              background: 'var(--card)', borderRadius: '12px',
              border: '1px solid var(--border)', marginBottom: '2rem',
              boxShadow: 'var(--shadow)',
            }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--accent)', lineHeight: 1 }}>
                  {Object.keys(allAnswers).filter(k => /^\d+$/.test(k)).length}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.25rem' }}>Answered</div>
              </div>
              <div style={{ width: 1, background: 'var(--border)' }} />
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#16a34a', lineHeight: 1 }}>
                  {currentSection-1}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.25rem' }}>Sections</div>
              </div>
            </div>
            <button
              className="btn btn-primary"
              style={{ padding: '0.9rem 2.5rem', fontSize: '1rem', fontWeight: 700, borderRadius: '10px' }}
              onClick={() => submitTest('manual')}
              disabled={submitting}
            >
              {submitting ? <><span className="spinner spinner-sm" />&nbsp;Submitting…</> : '📤 Submit Test Now'}
            </button>
            <p style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: '0.75rem' }}>
              You can also use the Submit button at the top right.
            </p>
            <style>{`
              @keyframes popIn {
                from { transform: scale(0.5); opacity: 0; }
                to   { transform: scale(1);   opacity: 1; }
              }
            `}</style>
          </div>
        ) : (
          questions.map((q, idx) => {
            const key      = questionKey(q, idx)
            const selected = allAnswers[key]
            return (
              <div key={key} className="question-card">
                <div className="question-number">Q{idx + 1} of {questions.length}</div>
                <div className="question-text">{q.question}</div>
                {q.questionImage && (
                  <img src={resolveImage(q.questionImage)} alt="Question" className="question-image" onError={(e) => { e.target.style.display = 'none' }} />
                )}
                <div className="options-list">
                  {q.options?.map((opt, optIdx) => {
                    const isSelected = selected === optIdx
                    return (
                      <div
                        key={optIdx}
                        className={`option-item ${isSelected ? 'selected' : ''} ${sectionLocked ? 'disabled' : ''}`}
                        onClick={() => handleAnswer(q, idx, optIdx)}
                        role="radio" aria-checked={isSelected} tabIndex={sectionLocked ? -1 : 0}
                        onKeyDown={(e) => e.key === 'Enter' && !sectionLocked && handleAnswer(q, idx, optIdx)}
                      >
                        <div className="option-radio" />
                        <div style={{flex:1,display:'flex',flexDirection:'column',gap:'0.35rem'}}>
                          {opt.text && <span>{opt.text}</span>}
                          {opt.imagePath && (
                            <img src={resolveImage(opt.imagePath)} alt={`Option ${optIdx + 1}`} className="option-img" onError={(e) => { e.target.style.display = 'none' }} />
                          )}
                          {!opt.text && !opt.imagePath && <span>Option {optIdx + 1}</span>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })
        )}
      </div>

      <div className="exam-footer">
        <div>
          <div className="text-sm font-semibold mb-1">
            {answeredInSection} / {questions.length} answered this section
          </div>
          <div className="progress-dots">
            {questions.map((q, i) => (
              <div key={i} className={`dot ${allAnswers[questionKey(q, i)] !== undefined ? 'answered' : ''}`} />
            ))}
          </div>
        </div>
        <div style={{display:'flex',gap:'0.5rem',alignItems:'center'}}>
          {canNext && (
            <button className="btn btn-primary" onClick={handleNextSection} disabled={loading}>
              {loading ? <span className="spinner spinner-sm" /> : 'Next Section →'}
            </button>
          )}
        </div>
      </div>

      {/* NEW STRICT CSS MODAL FOR PROCTORING WARNINGS */}
      {warningData && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 99999, background: 'rgba(0,0,0,0.85)',
          backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem'
        }}>
          <div style={{
            background: '#fff', color: '#1f2937', padding: '2.5rem', borderRadius: '12px',
            maxWidth: '450px', textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
            borderTop: warningData.isLastWarning ? '8px solid #dc2626' : '8px solid #f59e0b',
            animation: 'popIn 0.3s cubic-bezier(0.175,0.885,0.32,1.275)'
          }}>
            <div style={{ fontSize: '4.5rem', marginBottom: '0.5rem', lineHeight: 1 }}>
               {warningData.isLastWarning ? '🚨' : '⚠️'}
            </div>
            <h2 style={{ fontSize: '1.8rem', fontWeight: 800, margin: '0 0 1rem 0', color: warningData.isLastWarning ? '#dc2626' : '#d97706' }}>
              Violation Detected
            </h2>
            <p style={{ fontSize: '1.05rem', marginBottom: '1.5rem', lineHeight: 1.5, color: '#4b5563' }}>
              You have left the exam view or switched tabs. This activity is strictly prohibited and has been recorded.
            </p>
            <div style={{ background: warningData.isLastWarning ? '#fef2f2' : '#fef3c7', border: warningData.isLastWarning ? '1px solid #fecaca' : '1px solid #fde68a', padding: '1rem', borderRadius: '8px', marginBottom: '2rem' }}>
              <strong style={{ fontSize: '1.15rem', color: warningData.isLastWarning ? '#991b1b' : '#92400e' }}>
                {warningData.isLastWarning
                  ? 'This is your LAST warning. The next violation will auto-submit your test.'
                  : `You have ${warningData.chancesLeft} chance${warningData.chancesLeft > 1 ? 's' : ''} remaining.`}
              </strong>
            </div>
            <button
              onClick={resumeExam}
              style={{
                background: warningData.isLastWarning ? '#dc2626' : '#2563eb',
                color: 'white', border: 'none', padding: '1rem 2rem', fontSize: '1.1rem',
                fontWeight: 700, borderRadius: '8px', cursor: 'pointer', width: '100%',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', transition: 'transform 0.1s'
              }}
              onMouseOver={(e) => e.target.style.transform = 'scale(1.02)'}
              onMouseOut={(e) => e.target.style.transform = 'scale(1)'}
            >
              Return to Exam
            </button>
          </div>
        </div>
      )}
    </div>
  )
}