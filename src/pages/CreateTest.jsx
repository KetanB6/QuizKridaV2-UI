import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import Sidebar from '../components/Sidebar'
import Modal from '../components/Modal'
import FileUpload from '../components/FileUpload'
import CsvImportModal from '../components/CsvImportModal'
import { useAuth } from '../context/AuthContext'
import {
  apiCreateQuiz, apiSaveQuestions, apiUploadImage,
  apiBankTopics, apiBankQuestions, apiGenerateQuestions,
  getErrorMessage
} from '../api/client'
import { useQuery } from '@tanstack/react-query'

const DEFAULT_OPTION = { text: '', imagePath: '' }
const IMAGE_UPLOAD_RESTRICTED = true;
const DEFAULT_QUESTION = (quizId, secNum, secName, secWindow) => ({
  qno: null, quizId,
  sectionNumber: secNum,
  sectionName: secName,
  sectionWindow: secWindow,
  question: '',
  questionImage: '',
  options: [{ ...DEFAULT_OPTION }, { ...DEFAULT_OPTION }, { ...DEFAULT_OPTION }, { ...DEFAULT_OPTION }],
  correctOpt: 0,
})



/**
 * Map a single AI-returned question into our internal Question shape.
 *
 * Your AI service returns:
 *   { question, opt1, opt2, opt3, opt4, correctOpt: "opt2" }
 *
 * correctOpt is the STRING name of the correct field ("opt1"/"opt2"/"opt3"/"opt4").
 * We convert that to a 0-based index (opt1→0, opt2→1, opt3→2, opt4→3).
 *
 * Also handles legacy array format just in case the AI service changes:
 *   { question, options: [...], correctOpt: 1 }
 */
function mapAIQuestion(raw, quizId, secIdx, secName, secWindow) {
  // ── extract option texts ─────────────────────────────────────────────────
  let optTexts = []

  if (raw.opt1 !== undefined) {
    // Primary format: flat opt1/opt2/opt3/opt4 fields
    optTexts = [
      String(raw.opt1 || '').trim(),
      String(raw.opt2 || '').trim(),
      String(raw.opt3 || '').trim(),
      String(raw.opt4 || '').trim(),
    ]
  } else {
    // Fallback: options array (strings or objects)
    const rawOpts = raw.options || raw.choices || []
    optTexts = rawOpts.map(o =>
      typeof o === 'string' ? o.trim() : (o?.text || o?.option || '').trim()
    )
    while (optTexts.length < 4) optTexts.push('')
  }

  const options = optTexts.map(text => ({ text, imagePath: '' }))

  // ── resolve correct option as 0-based index ──────────────────────────────
  let correctOpt = 0
  const rawCorrect = raw.correctOpt ?? raw.correctOption ?? raw.correct ?? raw.answer ?? null

  if (rawCorrect !== null && rawCorrect !== undefined) {
    const s = String(rawCorrect).trim().toLowerCase()

    // "opt1" → 0, "opt2" → 1, "opt3" → 2, "opt4" → 3
    const optMatch = s.match(/^opt(\d+)$/)
    if (optMatch) {
      correctOpt = Number(optMatch[1]) - 1   // opt1 → 0, opt2 → 1 …

      // Already a numeric index
    } else if (!Number.isNaN(Number(s))) {
      correctOpt = Number(s)

      // Single letter: "a"→0, "b"→1, "c"→2, "d"→3
    } else if (/^[a-d]$/.test(s)) {
      correctOpt = s.charCodeAt(0) - 97   // 'a'=97

      // Full option text → find which option matches
    } else {
      const found = optTexts.findIndex(t => t.toLowerCase() === s)
      if (found !== -1) correctOpt = found
    }
  }

  // Clamp to valid range
  correctOpt = Math.max(0, Math.min(correctOpt, options.length - 1))

  return {
    qno: null,
    quizId,
    sectionNumber: secIdx + 1,
    sectionName: secName,
    sectionWindow: Number(secWindow),
    question: (raw.question || raw.text || raw.q || '').trim(),
    questionImage: '',
    options,
    correctOpt,
  }
}

/** Normalise question text for duplicate detection (lowercase, collapse spaces) */
const normaliseText = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()

export default function CreateTest() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [quizId, setQuizId] = useState(null)
  const [sections, setSections] = useState([{ name: '', window: 10 }])
  const [questions, setQuestions] = useState({})   // secIdx → Question[]
  const [activeSec, setActiveSec] = useState(0)
  const [importModal, setImportModal] = useState(false)
  const [bankTopicId, setBankTopicId] = useState(null)
  const [bankPage, setBankPage] = useState(0)
  const [selectedBank, setSelectedBank] = useState([])
  const [aiLoading, setAiLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadingKey, setUploadingKey] = useState(null)  // "secIdx-qIdx-field[-optIdx]"
  const [csvModal, setCsvModal] = useState(false)
  const quizForm = useForm()

  // ── Step 1: create quiz ────────────────────────────────────────────────
  const onCreateQuiz = async (data) => {
    try {
      const res = await apiCreateQuiz({
        quizId: 0,
        quizTitle: data.quizTitle,
        author: data.author || user?.name || user?.email,
        quizActivationWindow: Number(data.quizActivationWindow),
        showInstantScore: data.showInstantScore === 'true',
        premium: data.premium === 'true',
        status: false,
        createdBy: user?.email,
      })
      setQuizId(res.data)
      setQuestions({ 0: [] })
      toast.success(`Quiz created! ID: ${res.data}`)
      setStep(2)
    } catch (err) { toast.error(getErrorMessage(err)) }
  }

  // ── Sections ───────────────────────────────────────────────────────────
  const addSection = () => {
    const idx = sections.length
    setSections(s => [...s, { name: '', window: 10 }])
    setQuestions(q => ({ ...q, [idx]: [] }))
  }
  const updateSection = (idx, field, val) =>
    setSections(s => s.map((sec, i) => i === idx ? { ...sec, [field]: val } : sec))

  // ── Questions CRUD ─────────────────────────────────────────────────────
  const getSectionQs = (idx) => questions[idx] || []

  const addQuestion = (secIdx) => {
    const sec = sections[secIdx]
    setQuestions(prev => ({
      ...prev,
      [secIdx]: [...(prev[secIdx] || []), DEFAULT_QUESTION(quizId, secIdx + 1, sec.name, Number(sec.window))],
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
      const qs = [...(prev[secIdx] || [])]
      const opts = [...qs[qIdx].options]
      opts[optIdx] = { ...opts[optIdx], [field]: val }
      qs[qIdx] = { ...qs[qIdx], options: opts }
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
      const q = qs[qIdx]
      if (q.options.length <= 2) { toast('Need at least 2 options'); return prev }
      const opts = q.options.filter((_, i) => i !== optIdx)
      const correct = q.correctOpt > optIdx
        ? q.correctOpt - 1
        : q.correctOpt === optIdx ? 0 : q.correctOpt
      qs[qIdx] = { ...q, options: opts, correctOpt: correct }
      return { ...prev, [secIdx]: qs }
    })

  const removeQuestion = (secIdx, qIdx) =>
    setQuestions(prev => {
      const qs = [...(prev[secIdx] || [])]
      qs.splice(qIdx, 1)
      return { ...prev, [secIdx]: qs }
    })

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

  // ── AI Generate ────────────────────────────────────────────────────────
  const handleAIGenerate = async (secIdx) => {
    const sec = sections[secIdx]
    if (!sec.name.trim()) { toast.error('Set the section name first'); return }
    setAiLoading(true)
    try {
      const res = await apiGenerateQuestions(sec.name)
      const aiRaw = res.data

      // Normalise to array — AI service may return [] or { questions: [] }
      const rawList = Array.isArray(aiRaw)
        ? aiRaw
        : Array.isArray(aiRaw?.questions)
          ? aiRaw.questions
          : []

      if (!rawList.length) {
        toast.error('AI returned no questions — try again.')
        return
      }

      // Existing question texts for duplicate detection
      const existing = new Set(
        (questions[secIdx] || []).map(q => normaliseText(q.question))
      )

      let added = 0, skipped = 0
      const newQs = []

      for (const raw of rawList) {
        const mapped = mapAIQuestion(raw, quizId, secIdx, sec.name, sec.window)

        if (!mapped.question) { skipped++; continue }             // empty question
        if (existing.has(normaliseText(mapped.question))) {       // duplicate
          skipped++
          continue
        }

        existing.add(normaliseText(mapped.question))  // track newly added too
        newQs.push(mapped)
        added++
      }

      if (added === 0) {
        toast('All generated questions already exist — no new questions added.', { icon: '⚠️' })
        return
      }

      setQuestions(prev => ({
        ...prev,
        [secIdx]: [...(prev[secIdx] || []), ...newQs],
      }))

      if (skipped > 0) {
        toast.success(`Added ${added} question${added !== 1 ? 's' : ''} (${skipped} duplicate${skipped !== 1 ? 's' : ''} skipped)`)
      } else {
        toast.success(`Added ${added} question${added !== 1 ? 's' : ''} from AI`)
      }

    } catch (err) {
      toast.error('AI generation failed: ' + getErrorMessage(err))
    } finally {
      setAiLoading(false)
    }
  }

  // ── CSV Import ──────────────────────────────────────────────────────────
  const handleCsvImport = (rows) => {
    const normalise = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()
    const existingTexts = new Set(
      Object.values(questions).flat().map(q => normalise(q.question))
    )
    let added = 0, skipped = 0
    const toAdd = []
    const sec = sections[activeSec]
    for (const row of rows) {
      if (existingTexts.has(normalise(row.question))) { skipped++; continue }
      existingTexts.add(normalise(row.question))
      toAdd.push({
        ...DEFAULT_QUESTION(quizId, activeSec + 1, sec.name, Number(sec.window)),
        question: row.question,
        options: row.options.map(t => ({ text: t, imagePath: '' })),
        correctOpt: row.correctOpt,
      })
      added++
    }
    if (toAdd.length) {
      setQuestions(prev => ({
        ...prev,
        [activeSec]: [...(prev[activeSec] || []), ...toAdd],
      }))
    }
    if (added) toast.success(`${added} question${added !== 1 ? 's' : ''} imported from CSV`)
    if (skipped) toast(`${skipped} duplicate${skipped !== 1 ? 's' : ''} skipped`, { icon: '⚠️' })
  }

  // ── Bank Import ────────────────────────────────────────────────────────
  const { data: bankTopics } = useQuery({
    queryKey: ['bankTopics'],
    queryFn: () => apiBankTopics().then(r => r.data),
    enabled: importModal,
  })
  const { data: bankQs } = useQuery({
    queryKey: ['bankQs', bankTopicId, bankPage],
    queryFn: () => apiBankQuestions(bankTopicId, bankPage).then(r => r.data),
    enabled: !!bankTopicId && importModal,
  })
  const bankQuestions = bankQs?.content || []
  const bankTotalPages = bankQs?.page?.totalPages || 1

  const doImport = () => {
    const sec = sections[activeSec]
    const existing = new Set(
      (questions[activeSec] || []).map(q => normaliseText(q.question))
    )
    let added = 0, skipped = 0
    const mapped = []

    for (const bq of selectedBank) {
      if (existing.has(normaliseText(bq.question))) { skipped++; continue }
      existing.add(normaliseText(bq.question))
      // Bank options are plain strings — convert to { text, imagePath } objects
      mapped.push({
        qno: null,
        quizId,
        sectionNumber: activeSec + 1,
        sectionName: sec?.name || '',
        sectionWindow: Number(sec?.window || 10),
        question: bq.question,
        questionImage: '',
        options: (bq.options || []).map(o => ({ text: String(o), imagePath: '' })),
        correctOpt: bq.correctOpt ?? 0,
      })
      added++
    }

    if (added === 0) {
      toast('All selected questions already exist in this section.', { icon: '⚠️' })
      return
    }

    setQuestions(prev => ({ ...prev, [activeSec]: [...(prev[activeSec] || []), ...mapped] }))
    setSelectedBank([])
    setImportModal(false)
    if (skipped > 0) {
      toast.success(`Imported ${added} question${added !== 1 ? 's' : ''} (${skipped} duplicate${skipped !== 1 ? 's' : ''} skipped)`)
    } else {
      toast.success(`Imported ${added} question${added !== 1 ? 's' : ''}`)
    }
  }

  // ── Save & publish ─────────────────────────────────────────────────────
  const saveAll = async () => {
    const allQs = Object.values(questions).flat().filter(q => q.question.trim())
    if (!allQs.length) { toast.error('Add at least one question'); return }
    // Duplicate question text check
    const seen = new Set()
    for (const q of allQs) {
      const key = normaliseText(q.question)
      if (seen.has(key)) {
        toast.error(`Duplicate question: "${q.question.slice(0, 60)}" — remove it before saving.`)
        return
      }
      seen.add(key)
    }
    setSaving(true)
    try {
      await apiSaveQuestions(allQs)
      toast.success('Test saved! Activate it from the Dashboard.')
      navigate('/dashboard')
    } catch (err) { toast.error(getErrorMessage(err)) }
    finally { setSaving(false) }
  }

  // ══════════════════════════════════════════════════════════════════════
  // RENDER
  // ══════════════════════════════════════════════════════════════════════
  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        <div className="page-header">
          <button className="btn btn-ghost btn-sm mb-2" onClick={() => navigate('/dashboard')}>← Back</button>
          <h1 className="page-title">Create Test</h1>
        </div>

        {/* Step tabs */}
        <div className="tabs mb-3">
          {['Quiz Info', 'Sections & Questions'].map((label, i) => (
            <button
              key={i}
              className={`tab-btn ${step === i + 1 ? 'active' : ''}`}
              onClick={() => i + 1 <= step && setStep(i + 1)}
              disabled={i + 1 > step}
            >
              {step > i + 1 ? '✓ ' : `${i + 1}. `}{label}
            </button>
          ))}
        </div>

        {/* ── Step 1 ── */}
        {step === 1 && (
          <div className="card card-lg" style={{ maxWidth: 580 }}>
            <h2 style={{ marginBottom: '1.5rem', fontSize: '1.3rem' }}>Quiz Details</h2>
            <form onSubmit={quizForm.handleSubmit(onCreateQuiz)}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Quiz Title *</label>
                  <input
                    className={`form-input ${quizForm.formState.errors.quizTitle ? 'error' : ''}`}
                    placeholder="e.g. Psycology Of Money"
                    {...quizForm.register('quizTitle', { required: 'Title required' })}
                  />
                  {quizForm.formState.errors.quizTitle && (
                    <span className="form-error">{quizForm.formState.errors.quizTitle.message}</span>
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">Author Name</label>
                  <input className="form-input" placeholder='Morgan Housel'
                    {...quizForm.register('author')} />
                </div>
                <div className="form-group">
                  <label className="form-label">Activation Window (Minutes)</label>
                  <input type="number" min={0}
                    onKeyDown={(e) => {
                      // This physically blocks the user from typing '-' or 'e'
                      if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                        e.preventDefault();
                      }
                    }}
                    className="form-input" defaultValue={1440}
                    {...quizForm.register('quizActivationWindow')} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Show Instant Score?</label>
                    <select className="form-select" {...quizForm.register('showInstantScore')}>
                      <option value="false">No</option>
                      <option value="true">Yes</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Premium Exam?</label>
                    <select className="form-select" {...quizForm.register('premium')}>
                      <option value="false">No</option>
                      <option value="true">Yes</option>
                    </select>
                  </div>
                </div>
                <button className="btn btn-primary" type="submit"
                  disabled={quizForm.formState.isSubmitting}>
                  {quizForm.formState.isSubmitting
                    ? <><span className="spinner spinner-sm" /> Creating…</>
                    : 'Create Quiz & Continue →'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ── Step 2 ── */}
        {step === 2 && (
          <div>
            <div className="alert alert-info mb-3">
              Quiz ID: <strong>{quizId}</strong> — Add sections and questions below, then press Save.
            </div>

            {/* Section tabs */}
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

            {/* Section config */}
            <div className="card mb-3">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Section Name</label>
                  <input
                    className="form-input"
                    value={sections[activeSec]?.name || ''}
                    onChange={e => updateSection(activeSec, 'name', e.target.value)}
                    placeholder="e.g. Programming Basics"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Timer (minutes)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={sections[activeSec]?.window || 10}
                    onChange={e => updateSection(activeSec, 'window', e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button className="btn btn-primary btn-sm" onClick={() => addQuestion(activeSec)}>
                  + Add Question
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleAIGenerate(activeSec)}
                  disabled={aiLoading}
                >
                  {aiLoading
                    ? <><span className="spinner spinner-sm" />&nbsp;Generating…</>
                    : '🤖 AI Generate'}
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => { setImportModal(true); setBankTopicId(null); setBankPage(0); setSelectedBank([]) }}
                >
                  📚 Import from Bank
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setCsvModal(true)}
                >
                  📥 Import from CSV
                </button>
              </div>
            </div>

            {/* Question cards */}
            {getSectionQs(activeSec).map((q, qi) => (
              <div key={qi} className="card mb-2">
                {/* Card header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <span className="font-semibold text-sm">Question {qi + 1}</span>
                  <button className="btn-icon" title="Remove question" onClick={() => removeQuestion(activeSec, qi)}>🗑</button>
                </div>

                {/* Question text */}
                <div className="form-group mb-2">
                  <label className="form-label">Question</label>
                  <textarea
                    className="form-textarea"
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
                <label className="form-label mb-1">Options — click the radio to mark correct answer</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {q.options.map((opt, oi) => {
                    const isCorrect = q.correctOpt === oi
                    return (
                      <div
                        key={oi}
                        style={{
                          display: 'flex', gap: '0.6rem', alignItems: 'center',
                          padding: '0.5rem 0.75rem',
                          borderRadius: '8px',
                          border: `1.5px solid ${isCorrect ? 'var(--success)' : 'var(--border)'}`,
                          background: isCorrect ? 'var(--success-light)' : 'transparent',
                          transition: 'all 0.15s',
                        }}
                      >
                        <input
                          type="radio"
                          name={`correct-${activeSec}-${qi}`}
                          checked={isCorrect}
                          onChange={() => updateQ(activeSec, qi, 'correctOpt', oi)}
                          title="Mark as correct"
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
                        {/* Remove option — min 2 */}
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

                {/* Add option + correct indicator */}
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
                <p>No questions yet. Add manually, generate with AI, or import from bank.</p>
              </div>
            )}

            <div className="divider" />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-success btn-lg" onClick={saveAll} disabled={saving}>
                {saving
                  ? <><span className="spinner spinner-sm" />&nbsp;Saving…</>
                  : '💾 Save Test'}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Question Bank Modal */}
      <Modal open={importModal} onClose={() => setImportModal(false)} title="Import from Question Bank" size="lg">
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">Select Topic</label>
            <select
              className="form-select"
              value={bankTopicId || ''}
              onChange={e => { setBankTopicId(Number(e.target.value)); setBankPage(0) }}
            >
              <option value="">-- Select a topic --</option>
              {(bankTopics || []).map(t => (
                <option key={t.topicId} value={t.topicId}>{t.topic} ({t.author})</option>
              ))}
            </select>
          </div>
        </div>

        {bankTopicId && (
          <>
            <div className="table-wrap mb-3">
              <table>
                <thead>
                  <tr><th style={{ width: 40 }}></th><th>Question</th><th>Options</th><th>Correct</th></tr>
                </thead>
                <tbody>
                  {bankQuestions.map(bq => (
                    <tr key={bq.qno}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedBank.some(s => s.qno === bq.qno)}
                          onChange={e => {
                            if (e.target.checked) setSelectedBank(prev => [...prev, bq])
                            else setSelectedBank(prev => prev.filter(s => s.qno !== bq.qno))
                          }}
                        />
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>{bq.question}</td>
                      <td style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{bq.options?.join(' / ')}</td>
                      <td>
                        <span className="badge badge-green">
                          {String.fromCharCode(65 + (bq.correctOpt ?? 0))}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {!bankQuestions.length && (
                    <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)', padding: '1.5rem' }}>No questions</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="pagination">
                <button className="page-btn" disabled={bankPage === 0} onClick={() => setBankPage(p => p - 1)}>←</button>
                <span className="text-sm">Page {bankPage + 1} / {bankTotalPages}</span>
                <button className="page-btn" disabled={bankPage >= bankTotalPages - 1} onClick={() => setBankPage(p => p + 1)}>→</button>
              </div>
              <button className="btn btn-primary" disabled={!selectedBank.length} onClick={doImport}>
                Import {selectedBank.length} Selected
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* CSV Import Modal */}
      <CsvImportModal
        open={csvModal}
        onClose={() => setCsvModal(false)}
        onImport={handleCsvImport}
      />
    </div>
  )
}
