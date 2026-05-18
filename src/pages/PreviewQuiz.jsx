import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Sidebar from '../components/Sidebar'
import { apiPreviewQuiz, API_BASE } from '../api/client'

export const FILE_BASE = import.meta.env.VITE_FILE_BASE || `http://${window.location.hostname}:8080`

function resolveImage(path) {
  if (!path) return null
  if (path.startsWith('http')) return path

  const clean = path.replace(/^\/+/, '')
  return `${FILE_BASE}/${clean}`
}

export default function PreviewQuiz() {
  const { quizId } = useParams()
  const navigate = useNavigate()

  const { data, isLoading } = useQuery({
    queryKey: ['preview', quizId],
    queryFn: () => apiPreviewQuiz(quizId).then(r => r.data),
  })

  if (isLoading) return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        <div className="loading-screen" style={{height:'auto',padding:'3rem'}}>
          <div className="spinner" />
        </div>
      </main>
    </div>
  )

  const quiz      = data?.quiz
  const questions = data?.questions || []

  // Group by section number
  const sections = {}
  questions.forEach(q => {
    const key = q.sectionNumber ?? 1
    if (!sections[key]) sections[key] = { name: q.sectionName, window: q.sectionWindow, questions: [] }
    sections[key].questions.push(q)
  })

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        <div className="page-header">
          <button className="btn btn-ghost btn-sm mb-2" onClick={() => navigate('/dashboard')}>← Back</button>
          <h1 className="page-title">{quiz?.quizTitle}</h1>
          <p className="page-subtitle">By {quiz?.author} · Quiz #{quiz?.quizId}</p>
        </div>

        {/* Quiz meta */}
        <div className="card mb-3">
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))',gap:'1rem'}}>
            {[
              ['Status',         quiz?.status         ? 'Active'   : 'Inactive'],
              ['Premium',        quiz?.premium         ? 'Yes'      : 'No'],
              ['Instant Score',  quiz?.showInstantScore ? 'Yes'     : 'No'],
              ['Activation Win', `${quiz?.quizActivationWindow}h`],
            ].map(([label, value]) => (
              <div key={label}>
                <div style={{fontSize:'0.72rem',textTransform:'uppercase',
                    letterSpacing:'0.05em',color:'var(--muted)'}}>{label}</div>
                <div className="font-semibold" style={{marginTop:'0.2rem'}}>{value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Sections */}
        {Object.entries(sections).map(([secNum, sec]) => (
          <div key={secNum} className="card mb-3">
            <div style={{display:'flex',justifyContent:'space-between',
                alignItems:'center',marginBottom:'1rem'}}>
              <div>
                <h3 style={{marginBottom:'0.1rem'}}>{sec.name || `Section ${secNum}`}</h3>
                <span className="text-muted text-sm">
                  {sec.questions.length} questions · {sec.window} min timer
                </span>
              </div>
              <span className="badge badge-blue">Section {secNum}</span>
            </div>

            {sec.questions.map((q, idx) => (
              <div key={q.qno ?? `q-${secNum}-${idx}`}
                  style={{padding:'1rem 0',borderTop:'1px solid var(--border)'}}>
                <div className="question-number">Q{idx + 1}</div>
                <div className="question-text">{q.question}</div>

                {q.questionImage && (
                  <img src={resolveImage(q.questionImage)} alt=""
                      className="question-image" />
                )}

                <div className="options-list" style={{pointerEvents:'none'}}>
                  {q.options?.map((opt, i) => (
                    <div key={i}
                        className={`option-item ${i === q.correctOpt ? 'selected' : ''}`}>
                      <div className="option-radio" />
                      <div style={{flex:1}}>
                        {opt.text && <span>{opt.text}</span>}
                        {opt.imagePath && (
                          <img src={resolveImage(opt.imagePath)}
                              alt={`Option ${i+1}`} className="option-img" />
                        )}
                        {!opt.text && !opt.imagePath && <span>Option {i + 1}</span>}
                      </div>
                      {i === q.correctOpt && (
                        <span className="badge badge-green" style={{marginLeft:'auto'}}>✓ Correct</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}

        {questions.length === 0 && (
          <div className="empty-state card">
            <div className="empty-icon">❓</div>
            <p>No questions added yet.</p>
          </div>
        )}
      </main>
    </div>
  )
}
