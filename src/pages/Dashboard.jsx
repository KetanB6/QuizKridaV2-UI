import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import Sidebar from '../components/Sidebar'
import Modal from '../components/Modal'
import ShareModal from '../components/ShareModal'
import { useAuth } from '../context/AuthContext'
import {
  apiDashboard, apiSwitchQuiz, apiDeleteQuiz, apiGetResults,
  apiResetResult, apiDeleteSingleResult, apiSendResults, apiLiveAttendance,
  getErrorMessage
} from '../api/client'

function exportCSV(results, quizId) {
  if (!results?.length) return
  const headers = ['Roll No', 'Name', 'Class', 'Division', 'Score', 'Out Of']
  const rows = results.map(r => [r.rollNo, r.name, r.studentClass, r.division, r.score, r.outOf])
  const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `quiz_${quizId}_results.csv`
  a.click()
}

// Add a flag at the top of the file to control email sending restrictions
const EMAIL_SENDING_RESTRICTED = true;

export default function Dashboard() {
  const { user, isAdmin } = useAuth()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()

  // When admin navigates here from ManageStaff, location.state contains
  // { viewAs: staffEmail, viewAsName: staffName } — we show their quizzes.
  const viewAs     = location.state?.viewAs     || null
  const viewAsName = location.state?.viewAsName || null
  const activeEmail = viewAs || user?.email     // email used for API calls

  const [resultModal, setResultModal] = useState(null)
  const [liveModal,   setLiveModal]   = useState(null)
  const [shareModal,  setShareModal]  = useState(null)
  const [sendingResults, setSendingResults] = useState(false)

  const { data: quizzes, isLoading } = useQuery({
    queryKey: ['dashboard', activeEmail],
    queryFn:  () => apiDashboard(activeEmail).then(r => r.data),
    enabled:  !!activeEmail,
  })

  const { data: results, isLoading: resultsLoading } = useQuery({
    queryKey: ['results', resultModal?.quizId],
    queryFn: () => apiGetResults(resultModal.quizId).then(r => r.data),
    enabled: !!resultModal?.quizId,
  })

  const { data: liveData } = useQuery({
    queryKey: ['live', liveModal?.quizId],
    queryFn: () => apiLiveAttendance(liveModal.quizId).then(r => r.data),
    enabled: !!liveModal?.quizId,
    refetchInterval: 5000,
  })

  const handleSwitch = async (quizId) => {
    try {
      await apiSwitchQuiz(quizId)
      queryClient.invalidateQueries(['dashboard'])
      toast.success('Quiz status updated')
    } catch (err) { toast.error(getErrorMessage(err)) }
  }

  const handleDelete = async (quizId) => {
    if (!confirm('Delete this quiz? This cannot be undone.')) return
    try {
      await apiDeleteQuiz(quizId)
      queryClient.invalidateQueries(['dashboard'])
      toast.success('Quiz deleted')
    } catch (err) { toast.error(getErrorMessage(err)) }
  }

  const handleResetResults = async (quizId) => {
    if (!confirm('Reset all results for this quiz?')) return
    try {
      await apiResetResult(quizId)
      queryClient.invalidateQueries(['results', quizId])
      toast.success('Results reset')
    } catch (err) { toast.error(getErrorMessage(err)) }
  }

  const handleDeleteSingle = async (srNo) => {
    try {
      await apiDeleteSingleResult(srNo)
      queryClient.invalidateQueries(['results', resultModal?.quizId])
      toast.success('Result deleted')
    } catch (err) { toast.error(getErrorMessage(err)) }
  }

  const handleSendResults = async () => {
    if (EMAIL_SENDING_RESTRICTED) {
      toast.error('Sending results through email is prohibited as this site is for demo purposes and specially developed for a college environment.');
      return;
    }

    if (!confirm(`Send results to all students for "${resultModal?.title}"?`)) return
    setSendingResults(true)
    try {
      await apiSendResults(resultModal.quizId)
      toast.success('Results sent to students!')
    } catch (err) { toast.error(getErrorMessage(err)) }
    finally { setSendingResults(false) }
  }

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">

        {/* "Viewing as staff" banner — shown when admin browses a staff member's dashboard */}
        {viewAs && (
          <div className="alert alert-info mb-3" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>
              👁 Viewing dashboard of <strong>{viewAsName || viewAs}</strong> ({viewAs})
            </span>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => navigate('/manage/staff')}
            >
              ← Back to Staff
            </button>
          </div>
        )}

        <div className="page-header">
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:'1rem'}}>
            <div>
              <h1 className="page-title">
                {viewAs ? `${viewAsName || viewAs}'s Tests` : 'Dashboard'}
              </h1>
              <p className="page-subtitle">
                {viewAs
                  ? `Tests created by ${viewAs}`
                  : 'Manage your quizzes and monitor results.'}
              </p>
            </div>
            {/* Only show Create Test when viewing own dashboard, not a staff member's */}
            {!viewAs && (
              <button className="btn btn-primary" onClick={() => navigate('/dashboard/create')}>
                ➕ Create Test
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="loading-screen" style={{height:'auto', padding:'3rem'}}>
            <div className="spinner" />
          </div>
        ) : !quizzes?.length ? (
          <div className="empty-state card">
            <div className="empty-icon">📝</div>
            <h3>No Tests Yet</h3>
            <p>Create your first test to get started.</p>
            {/* <button className="btn btn-primary mt-2" onClick={() => navigate('/dashboard/create')}>
              Create Test
            </button> */}
          </div>
        ) : (
          <div className="quiz-grid">
            {quizzes.map(q => (
              <div key={q.quizId} className="quiz-card">
                <div className="quiz-card-header">
                  <div className="quiz-card-id">Quiz #{q.quizId}</div>
                  <div className="quiz-card-title">{q.quizTitle}</div>
                  <div className="quiz-card-meta">
                    <span className={`badge ${q.status ? 'badge-green' : 'badge-gray'}`}>
                      {q.status ? '● Active' : '○ Inactive'}
                    </span>
                    {q.premium && <span className="badge badge-yellow">⭐ Premium</span>}
                    {q.showInstantScore && <span className="badge badge-blue">⚡ Instant Score</span>}
                  </div>
                </div>
                <div className="quiz-card-body">
                  <div className="quiz-card-info">
                    <div className="quiz-card-info-item">
                      <span className="quiz-card-info-label">Author</span>
                      <span className="quiz-card-info-value">{q.author || q.createdBy}</span>
                    </div>
                    <div className="quiz-card-info-item">
                      <span className="quiz-card-info-label">Window</span>
                      <span className="quiz-card-info-value">{q.quizActivationWindow} M</span>
                    </div>
                  </div>
                  <div style={{display:'flex', alignItems:'center', gap:'0.5rem'}}>
                    <span className="text-sm text-muted">Active:</span>
                    <label className="toggle">
                      <input
                        type="checkbox"
                        checked={!!q.status}
                        onChange={() => handleSwitch(q.quizId)}
                      />
                      <span className="toggle-slider" />
                    </label>
                  </div>
                </div>
                <div className="quiz-card-actions">
                  <button className="btn btn-ghost btn-sm"
                    onClick={() => navigate(`/dashboard/preview/${q.quizId}`)}>
                    👁 Preview
                  </button>
                  <button className="btn btn-ghost btn-sm"
                    onClick={() => navigate(`/dashboard/edit/${q.quizId}`)}>
                    ✏️ Edit
                  </button>
                  <button className="btn btn-ghost btn-sm"
                    onClick={() => setResultModal({ quizId: q.quizId, title: q.quizTitle })}>
                    📊 Results
                  </button>
                  <button className="btn btn-ghost btn-sm"
                    onClick={() => setLiveModal({ quizId: q.quizId, title: q.quizTitle })}>
                    👥 Live
                  </button>
                  <button className="btn btn-ghost btn-sm"
                    onClick={() => setShareModal({ quizId: q.quizId, quizTitle: q.quizTitle })}>
                    🔗 Share
                  </button>
                  <button className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(q.quizId)}>
                    🗑
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Results Modal */}
      <Modal
        open={!!resultModal}
        onClose={() => setResultModal(null)}
        title={`Results — ${resultModal?.title}`}
        size="xl"
      >
        <div style={{display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:'0.5rem', marginBottom:'1rem'}}>
          <div className="flex gap-1">
            <button className="btn btn-ghost btn-sm"
              onClick={() => exportCSV(results, resultModal?.quizId)}>
              ⬇ Export CSV
            </button>
            <button className="btn btn-ghost btn-sm"
              onClick={() => handleResetResults(resultModal?.quizId)}>
              🔄 Reset Results
            </button>
          </div>
          {isAdmin && (
            <button
              className="btn btn-primary btn-sm"
              onClick={handleSendResults}
              disabled={sendingResults}
            >
              {sendingResults ? <><span className="spinner spinner-sm" /> Sending...</> : '📧 Send Results'}
            </button>
          )}
        </div>

        {resultsLoading ? (
          <div className="loading-screen" style={{height:'auto', padding:'2rem'}}>
            <div className="spinner" />
          </div>
        ) : !results?.length ? (
          <div className="empty-state" style={{padding:'2rem'}}>
            <div className="empty-icon">📊</div>
            <p>No results yet.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Roll No</th>
                  <th>Name</th>
                  <th>Class</th>
                  <th>Division</th>
                  <th>Score</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r, i) => (
                  <tr key={i}>
                    <td>{r.rollNo}</td>
                    <td>{r.name}</td>
                    <td>{r.studentClass}</td>
                    <td>{r.division}</td>
                    <td>
                      <span className={`badge ${r.score >= r.outOf * 0.6 ? 'badge-green' : 'badge-red'}`}>
                        {r.score}/{r.outOf}
                      </span>
                    </td>
                    <td>
                      <button className="btn-icon" title="Delete" onClick={() => handleDeleteSingle(r.srNo || i)}>🗑</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Live Attendance Modal */}
      <Modal open={!!liveModal} onClose={() => setLiveModal(null)} title={`Live — ${liveModal?.title}`}>
        {!liveData?.length ? (
          <div className="empty-state" style={{padding:'1.5rem'}}>
            <p>No participants yet. Refreshing every 5s...</p>
            <div className="spinner spinner-sm mt-2" />
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Time</th></tr>
              </thead>
              <tbody>
                {liveData.map((p, i) => (
                  <tr key={i}>
                    <td>{p.name}</td>
                    <td>{p.email}</td>
                    <td>{p.attendTime ? new Date(p.attendTime).toLocaleTimeString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
      {/* Share Modal */}
      <ShareModal
        open={!!shareModal}
        onClose={() => setShareModal(null)}
        quizId={shareModal?.quizId}
        quizTitle={shareModal?.quizTitle}
      />
    </div>
  )
}
