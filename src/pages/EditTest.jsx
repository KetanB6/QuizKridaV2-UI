import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import Sidebar from '../components/Sidebar'
import FileUpload from '../components/FileUpload'
import {
  apiPreviewQuiz, apiEditQuiz,
  apiUploadImage, getErrorMessage,
} from '../api/client'

// ── helpers ───────────────────────────────────────────────────────────────

const DEFAULT_OPTION = { text: '', imagePath: '' }
const IMAGE_UPLOAD_RESTRICTED = true;

const blankQuestion = (quizId, secNum, secName, secWindow) => ({
  qno:           null,
  quizId:        Number(quizId),
  sectionNumber: secNum,
  sectionName:   secName,
  sectionWindow: Number(secWindow),
  question:      '',
  questionImage: '',
  options:       [{ ...DEFAULT_OPTION }, { ...DEFAULT_OPTION },
                  { ...DEFAULT_OPTION }, { ...DEFAULT_OPTION }],
  correctOpt:    0,
})

const normaliseText = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()

function resolveImage(path) {
  if (!path) return null
  if (path.startsWith('http')) return path
  return '/' + path.replace(/^\/+/, '')
}

// ═════════════════════════════════════════════════════════════════════════════

export default function EditTest() {
  const { quizId } = useParams()
  const navigate   = useNavigate()

  // ── load quiz via preview endpoint ──────────────────────────────────────
  const { data, isLoading, isError } = useQuery({
    queryKey: ['preview', quizId],
    queryFn:  () => apiPreviewQuiz(quizId).then(r => r.data),
  })

  // ── local editable state ─────────────────────────────────────────────────
  const [quizInfo,      setQuizInfo]      = useState(null)   // Quizzes object
  const [sections,      setSections]      = useState([])     // [{name,window}]
  const [questions,     setQuestions]     = useState({})     // {secIdx: Question[]}
  const [activeSec,     setActiveSec]     = useState(0)
  const [deletedQnos,   setDeletedQnos]   = useState([])     // qno[]  to send in questionNos
  const [saving,        setSaving]        = useState(false)
  const [uploadingKey,  setUploadingKey]  = useState(null)
  const [hydrated,      setHydrated]      = useState(false)

  // ── hydrate state from loaded data ───────────────────────────────────────
  useEffect(() => {
    if (!data || hydrated) return

    const quiz  = data.quiz       || data        // QuizDTO or Quizzes
    const allQs = data.questions  || []

    // Reconstruct Quizzes info
    setQuizInfo({
      quizId:               quiz.quizId,
      quizTitle:            quiz.quizTitle            || '',
      author:               quiz.author               || '',
      quizActivationWindow: quiz.quizActivationWindow || 24,
      duration:             quiz.duration             || 60,
      showInstantScore:     quiz.showInstantScore      ?? false,
      premium:              quiz.premium               ?? false,
      status:               quiz.status                ?? false,
      createdBy:            quiz.createdBy             || '',
    })

    // Group questions by sectionNumber (1-based → secIdx = sectionNumber - 1)
    const secMap = {}
    allQs.forEach(q => {
      const idx = (q.sectionNumber ?? 1) - 1
      if (!secMap[idx]) secMap[idx] = []
      secMap[idx].push({ ...q })
    })

    // Build sections array from unique section metadata
    const secMeta = {}
    allQs.forEach(q => {
      const idx = (q.sectionNumber ?? 1) - 1
      if (!secMeta[idx]) {
        secMeta[idx] = { name: q.sectionName || `Section ${idx + 1}`, window: q.sectionWindow || 10 }
      }
    })
    const maxIdx  = Math.max(...Object.keys(secMeta).map(Number), 0)
    const secArr  = Array.from({ length: maxIdx + 1 }, (_, i) =>
      secMeta[i] || { name: `Section ${i + 1}`, window: 10 }
    )

    setSections(secArr)
    setQuestions(secMap)
    setHydrated(true)
  }, [data, hydrated])

  // ── section helpers ───────────────────────────────────────────────────────
  const addSection = () => {
    const idx = sections.length
    setSections(prev => [...prev, { name: '', window: 10 }])
    setActiveSec(idx)
  }

  const updateSection = (idx, field, val) =>
    setSections(prev => prev.map((s, i) => i === idx ? { ...s, [field]: val } : s))

  // ── question helpers ──────────────────────────────────────────────────────
  const getSectionQs = (idx) => questions[idx] || []

  const addQuestion = (secIdx) => {
    const sec = sections[secIdx]
    setQuestions(prev => ({
      ...prev,
      [secIdx]: [...(prev[secIdx] || []), blankQuestion(quizId, secIdx + 1, sec.name, sec.window)],
    }))
  }

  const updateQ = (secIdx, qIdx, field, val) =>
    setQuestions(prev => {
      const qs = [...(prev[secIdx] || [])]
      qs[qIdx] = { ...qs[qIdx], [field]: val }
      return { ...prev, [secIdx]: qs }
    })

  const updateOpt = (secIdx, qIdx, optIdx, field, val) =>
    setQuestions(prev => {
      const qs   = [...(prev[secIdx] || [])]
      const opts = [...qs[qIdx].options]
      opts[optIdx] = { ...opts[optIdx], [field]: val }
      qs[qIdx]     = { ...qs[qIdx], options: opts }
      return { ...prev, [secIdx]: qs }
    })

  const addOption = (secIdx, qIdx) =>
    setQuestions(prev => {
      const qs = [...(prev[secIdx] || [])]
      qs[qIdx] = { ...qs[qIdx], options: [...qs[qIdx].options, { ...DEFAULT_OPTION }] }
      return { ...prev, [secIdx]: qs }
    })

  const removeOption = (secIdx, qIdx, optIdx) =>
    setQuestions(prev => {
      const qs = [...(prev[secIdx] || [])]
      const q  = qs[qIdx]
      if (q.options.length <= 2) { toast('Minimum 2 options required'); return prev }
      const opts    = q.options.filter((_, i) => i !== optIdx)
      const correct = q.correctOpt > optIdx ? q.correctOpt - 1
        : q.correctOpt === optIdx ? 0 : q.correctOpt
      qs[qIdx] = { ...q, options: opts, correctOpt: correct }
      return { ...prev, [secIdx]: qs }
    })

  const removeQuestion = (secIdx, qIdx) => {
    const q = getSectionQs(secIdx)[qIdx]
    // Track real qno for deletion payload
    if (q?.qno != null && !Number.isNaN(Number(q.qno))) {
      setDeletedQnos(prev => [...prev, Number(q.qno)])
    }
    setQuestions(prev => {
      const qs = (prev[secIdx] || []).filter((_, i) => i !== qIdx)
      return { ...prev, [secIdx]: qs }
    })
  }

  // ── image upload ──────────────────────────────────────────────────────────
 const handleUploadImage = async (secIdx, qIdx, file, field, optIdx) => {
  if (IMAGE_UPLOAD_RESTRICTED) {
    toast.error('Image uploading is prohibited as the backend is deployed on a free tier plan.');
    return;
  }

  const key = `${secIdx}-${qIdx}-${field}${optIdx != null ? `-${optIdx}` : ''}`;
  setUploadingKey(key);
  try {
    const res = await apiUploadImage(file);
    const path = typeof res.data === 'string' ? res.data : String(res.data);
    if (field === 'questionImage') updateQ(secIdx, qIdx, 'questionImage', path);
    else updateOpt(secIdx, qIdx, optIdx, 'imagePath', path);
    toast.success('Image uploaded');
  } catch (err) {
    toast.error(getErrorMessage(err));
    throw err; // re-throw so FileUpload shows error state
  } finally {
    setUploadingKey(null);
  }
};

  // ── sync section metadata into all questions of that section ──────────────
  const syncSectionToQuestions = (secIdx) => {
    const sec = sections[secIdx]
    setQuestions(prev => {
      const qs = (prev[secIdx] || []).map(q => ({
        ...q,
        sectionNumber: secIdx + 1,
        sectionName:   sec.name,
        sectionWindow: Number(sec.window),
      }))
      return { ...prev, [secIdx]: qs }
    })
  }

  // ── save / publish ────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!quizInfo?.quizTitle?.trim()) { toast.error('Quiz title is required'); return }

    setSaving(true)
    try {
      // 1. Sync section metadata into every question
      sections.forEach((_, idx) => syncSectionToQuestions(idx))

      const allQs = Object.values(questions).flat().filter(q => q.question.trim())

      if (!allQs.length) { toast.error('Add at least one question'); setSaving(false); return }

      // Duplicate question text check
      const seen = new Set()
      for (const q of allQs) {
        const key = normaliseText(q.question)
        if (seen.has(key)) {
          toast.error(`Duplicate question: "${q.question.slice(0, 60)}" — remove duplicates before saving.`)
          setSaving(false)
          return
        }
        seen.add(key)
      }

      // 2. PUT EditQuizDTO — quiz info + deleted question numbers
      //    questionNos = array of qno integers that were deleted by the user
      const editPayload = {
        quiz: {
          quiz:      quizInfo,
          questions: allQs,
        },
        questionNos: deletedQnos,
      }
      await apiEditQuiz(editPayload)

      toast.success('Quiz updated successfully!')
      navigate('/dashboard')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════════

  if (isLoading || !hydrated) {
    return (
      <div className="dashboard-layout">
        <Sidebar />
        <main className="dashboard-main">
          <div className="loading-screen" style={{ height: 'auto', padding: '4rem' }}>
            <div className="spinner" />
            <p className="text-muted mt-2">Loading quiz…</p>
          </div>
        </main>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="dashboard-layout">
        <Sidebar />
        <main className="dashboard-main">
          <div className="alert alert-danger">Failed to load quiz. Please go back and try again.</div>
          <button className="btn btn-ghost mt-2" onClick={() => navigate('/dashboard')}>← Dashboard</button>
        </main>
      </div>
    )
  }

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">

        {/* Header */}
        <div className="page-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <button className="btn btn-ghost btn-sm mb-1" onClick={() => navigate('/dashboard')}>← Dashboard</button>
              <h1 className="page-title">Edit Test</h1>
              <p className="page-subtitle">Quiz #{quizId}</p>
            </div>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving || !!uploadingKey}>
              {saving
                ? <><span className="spinner spinner-sm" />&nbsp;Saving…</>
                : '💾 Save Changes'}
            </button>
          </div>
        </div>

        {/* ── Quiz Info card ── */}
        <div className="card mb-3">
          <h3 style={{ marginBottom: '1rem' }}>Quiz Details</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Quiz Title *</label>
              <input
                className="form-input"
                value={quizInfo?.quizTitle || ''}
                onChange={e => setQuizInfo(prev => ({ ...prev, quizTitle: e.target.value }))}
                placeholder="e.g. Mid-Term Exam 2025"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Author</label>
              <input
                className="form-input"
                value={quizInfo?.author || ''}
                onChange={e => setQuizInfo(prev => ({ ...prev, author: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Activation Window (hrs)</label>
              <input
                type="number" className="form-input"
                value={quizInfo?.quizActivationWindow || 24}
                onChange={e => setQuizInfo(prev => ({ ...prev, quizActivationWindow: Number(e.target.value) }))}
              />
            </div>
            {/* <div className="form-group">
              <label className="form-label">Duration (mins)</label>
              <input
                type="number" className="form-input"
                value={quizInfo?.duration || 60}
                onChange={e => setQuizInfo(prev => ({ ...prev, duration: Number(e.target.value) }))}
              />
            </div> */}
            <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap', paddingTop: '0.5rem' }}>
              {[
                ['showInstantScore', '⚡ Instant Score'],
                ['premium',          '⭐ Premium'],
                ['status',           '✅ Active'],
              ].map(([field, label]) => (
                <label key={field} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontSize: '0.875rem', fontWeight: 500 }}>
                  <input
                    type="checkbox"
                    checked={!!quizInfo?.[field]}
                    onChange={e => setQuizInfo(prev => ({ ...prev, [field]: e.target.checked }))}
                    style={{ width: 16, height: 16, accentColor: 'var(--accent)' }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* ── Section tabs ── */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.5rem', alignItems: 'center' }}>
          {sections.map((sec, i) => (
            <button
              key={i}
              className={`tab-btn ${activeSec === i ? 'active' : ''}`}
              style={{ border: '1px solid var(--border)', borderRadius: '8px' }}
              onClick={() => setActiveSec(i)}
            >
              {sec.name || `Section ${i + 1}`}
              <span className="badge badge-blue" style={{ marginLeft: '0.4rem' }}>
                {getSectionQs(i).length}
              </span>
            </button>
          ))}
          <button className="btn btn-ghost btn-sm" onClick={addSection}>+ Add Section</button>
        </div>

        {/* ── Active section config ── */}
        <div className="card mb-3">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Section Name</label>
              <input
                className="form-input"
                value={sections[activeSec]?.name || ''}
                onChange={e => updateSection(activeSec, 'name', e.target.value)}
                placeholder="e.g. Algorithms"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Timer (minutes)</label>
              <input
                type="number" className="form-input"
                value={sections[activeSec]?.window || 10}
                onChange={e => updateSection(activeSec, 'window', e.target.value)}
              />
            </div>
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => addQuestion(activeSec)}>
            + Add Question
          </button>
        </div>

        {/* ── Question cards ── */}
        {getSectionQs(activeSec).map((q, qi) => (
          <div key={qi} className="card mb-2">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="font-semibold text-sm">Question {qi + 1}</span>
                {q.qno && (
                  <span className="badge badge-blue" style={{ fontSize: '0.7rem' }}>qno: {q.qno}</span>
                )}
                {!q.qno && (
                  <span className="badge" style={{ fontSize: '0.7rem', background: 'var(--success-light)', color: 'var(--success)' }}>NEW</span>
                )}
              </div>
              <button className="btn-icon" title="Delete question" onClick={() => removeQuestion(activeSec, qi)}>🗑</button>
            </div>

            {/* Question text */}
            <div className="form-group mb-2">
              <label className="form-label">Question</label>
              <textarea
                className="form-textarea" rows={2}
                value={q.question}
                onChange={e => updateQ(activeSec, qi, 'question', e.target.value)}
                placeholder="Enter question text…"
              />
            </div>

            {/* Question image */}
            <div className="form-group mb-3">
              <label className="form-label">Question Image (optional)</label>
              <FileUpload
                label="Choose question image"
                serverSrc={q.questionImage || null}
                onUpload={async (file) => { await handleUploadImage(activeSec, qi, file, 'questionImage') }}
                onRemove={() => updateQ(activeSec, qi, 'questionImage', '')}
              />
            </div>

            {/* Options — dynamic */}
            <label className="form-label mb-1">Options — click radio to mark correct answer</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {q.options.map((opt, oi) => {
                const isCorrect = q.correctOpt === oi
                return (
                  <div
                    key={oi}
                    style={{
                      display: 'flex', gap: '0.6rem', alignItems: 'center',
                      padding: '0.5rem 0.75rem', borderRadius: '8px',
                      border: `1.5px solid ${isCorrect ? 'var(--success)' : 'var(--border)'}`,
                      background: isCorrect ? 'var(--success-light)' : 'transparent',
                      transition: 'all 0.15s',
                    }}
                  >
                    <input
                      type="radio"
                      name={`correct-edit-${activeSec}-${qi}`}
                      checked={isCorrect}
                      onChange={() => updateQ(activeSec, qi, 'correctOpt', oi)}
                      style={{ accentColor: 'var(--success)', width: 16, height: 16, flexShrink: 0 }}
                    />
                    <span style={{ fontWeight: 700, fontSize: '0.8rem', width: 20, flexShrink: 0, color: isCorrect ? 'var(--success)' : 'var(--muted)' }}>
                      {String.fromCharCode(65 + oi)}
                    </span>
                    <input
                      className="form-input"
                      style={{ flex: 1, border: 'none', background: 'transparent', padding: '0.2rem 0' }}
                      value={opt.text}
                      placeholder={`Option ${oi + 1}`}
                      onChange={e => updateOpt(activeSec, qi, oi, 'text', e.target.value)}
                    />
                    <div style={{ flexShrink: 0, width: 130 }}>
                      <FileUpload
                        label="Opt image"
                        serverSrc={opt.imagePath || null}
                        onUpload={async (file) => { await handleUploadImage(activeSec, qi, file, 'optImage', oi) }}
                        onRemove={() => updateOpt(activeSec, qi, oi, 'imagePath', '')}
                      />
                    </div>
                    {q.options.length > 2 && (
                      <button
                        className="btn-icon"
                        style={{ fontSize: '0.75rem', color: 'var(--danger)', flexShrink: 0 }}
                        onClick={() => removeOption(activeSec, qi, oi)}
                        title="Remove option"
                      >✕</button>
                    )}
                  </div>
                )
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
              <button className="btn btn-ghost btn-sm" style={{ fontSize: '0.8rem' }} onClick={() => addOption(activeSec, qi)}>
                + Add Option
              </button>
              <div className="text-sm" style={{ color: 'var(--success)', fontWeight: 600 }}>
                ✓ Correct: Option {String.fromCharCode(65 + (q.correctOpt ?? 0))} (index {q.correctOpt ?? 0})
              </div>
            </div>
          </div>
        ))}

        {getSectionQs(activeSec).length === 0 && (
          <div className="empty-state card">
            <div className="empty-icon">❓</div>
            <p>No questions in this section. Add one above.</p>
          </div>
        )}

        {/* Deleted questions tracker */}
        {deletedQnos.length > 0 && (
          <div className="alert alert-warning mt-2" style={{ fontSize: '0.8rem' }}>
            🗑 {deletedQnos.length} existing question{deletedQnos.length !== 1 ? 's' : ''} marked for deletion
            (qno: {deletedQnos.join(', ')}). They will be removed when you save.
          </div>
        )}

        <div className="divider" />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingBottom: '2rem' }}>
          <button className="btn btn-ghost" onClick={() => navigate('/dashboard')}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving || !!uploadingKey}>
            {saving
              ? <><span className="spinner spinner-sm" />&nbsp;Saving…</>
              : '💾 Save Changes'}
          </button>
        </div>

      </main>
    </div>
  )
}
