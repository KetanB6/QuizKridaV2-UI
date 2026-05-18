import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import Sidebar from '../components/Sidebar'
import Modal from '../components/Modal'
import CsvImportModal from '../components/CsvImportModal'
import { useAuth } from '../context/AuthContext'
import {
  apiBankTopics, apiBankQuestions,
  apiBankSaveTopic, apiBankSaveQuestions,
  apiBankDeleteTopic, apiBankDeleteQuestion,
  getErrorMessage,
} from '../api/client'

// ── Blank question for the "add questions" form ───────────────────────────
const blankQuestion = (topicId, topicName) => ({
  qno:       0,
  topicId,
  topic:     topicName,
  question:  '',
  options:   ['', '', '', ''],   // start with 4, user can add/remove
  correctOpt: 0,
})

export default function ManageBank() {
  const { user } = useAuth()
  const qc = useQueryClient()

  // ── UI state ─────────────────────────────────────────────────────────────
  const [activeTopic,   setActiveTopic]   = useState(null)   // QuestionBankTopic object
  const [page,          setPage]          = useState(0)
  const [addTopicModal, setAddTopicModal] = useState(false)
  const [addQsModal,    setAddQsModal]    = useState(false)
  const [csvModal,      setCsvModal]      = useState(false)
  const [topicForm,     setTopicForm]     = useState({ topic: '', author: '' })
  const [newQuestions,  setNewQuestions]  = useState([])      // questions being drafted
  const [savingTopic,   setSavingTopic]   = useState(false)
  const [savingQs,      setSavingQs]      = useState(false)
  const [deletingTopic, setDeletingTopic] = useState(null)
  const [deletingQ,     setDeletingQ]     = useState(null)

  // ── Queries ───────────────────────────────────────────────────────────────
  const { data: topics = [], isLoading: topicsLoading } = useQuery({
    queryKey: ['bankTopics'],
    queryFn:  () => apiBankTopics().then(r => r.data),
  })

  const { data: pageData, isLoading: qsLoading } = useQuery({
    queryKey: ['bankQs', activeTopic?.topicId, page],
    queryFn:  () => apiBankQuestions(activeTopic.topicId, page).then(r => r.data),
    enabled:  !!activeTopic,
  })

  const questions   = pageData?.content        || []
  const totalPages  = pageData?.page?.totalPages || 1

  // ── Create topic ──────────────────────────────────────────────────────────
  const handleSaveTopic = async () => {
    if (!topicForm.topic.trim()) { toast.error('Topic name is required'); return }
    setSavingTopic(true)
    try {
      await apiBankSaveTopic({
        topicId: 0,
        email:   user?.email || '',
        topic:   topicForm.topic.trim(),
        author:  topicForm.author.trim() || user?.name || user?.email || '',
      })
      toast.success('Topic created!')
      qc.invalidateQueries({ queryKey: ['bankTopics'] })
      setAddTopicModal(false)
      setTopicForm({ topic: '', author: '' })
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSavingTopic(false)
    }
  }

  // ── Delete topic ──────────────────────────────────────────────────────────
  const handleDeleteTopic = async (t) => {
    if (!window.confirm(`Delete topic "${t.topic}" and all its questions?`)) return
    setDeletingTopic(t.topicId)
    try {
      await apiBankDeleteTopic(t.topicId)
      toast.success('Topic deleted')
      if (activeTopic?.topicId === t.topicId) setActiveTopic(null)
      qc.invalidateQueries({ queryKey: ['bankTopics'] })
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeletingTopic(null)
    }
  }

  // ── CSV Import ──────────────────────────────────────────────────────────────
  const handleCsvImport = (rows) => {
    // rows = [{question, options: string[], correctOpt}]
    const normalise = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()
    const existingTexts = new Set(newQuestions.map(q => normalise(q.question)))
    let added = 0, skipped = 0
    const toAdd = []
    for (const row of rows) {
      if (existingTexts.has(normalise(row.question))) { skipped++; continue }
      existingTexts.add(normalise(row.question))
      toAdd.push({
        qno:       null,
        topicId:   activeTopic?.topicId || 0,
        topic:     activeTopic?.topic   || '',
        question:  row.question,
        options:   row.options,
        correctOpt: row.correctOpt,
      })
      added++
    }
    if (toAdd.length) setNewQuestions(prev => [...prev, ...toAdd])
    if (added)   toast.success(`${added} question${added !== 1 ? 's' : ''} imported from CSV`)
    if (skipped) toast(`${skipped} duplicate${skipped !== 1 ? 's' : ''} skipped`, { icon: '⚠️' })
  }

  // ── Open "Add Questions" modal ────────────────────────────────────────────
  const openAddQs = () => {
    setNewQuestions([blankQuestion(activeTopic.topicId, activeTopic.topic)])
    setAddQsModal(true)
  }

  // ── Draft question helpers ────────────────────────────────────────────────
  const updateDraftQ = (qi, field, value) => {
    setNewQuestions(prev => prev.map((q, i) => i === qi ? { ...q, [field]: value } : q))
  }

  const updateDraftOpt = (qi, oi, value) => {
    setNewQuestions(prev => prev.map((q, i) => {
      if (i !== qi) return q
      const opts = [...q.options]
      opts[oi] = value
      return { ...q, options: opts }
    }))
  }

  const addDraftOption = (qi) => {
    setNewQuestions(prev => prev.map((q, i) =>
      i === qi ? { ...q, options: [...q.options, ''] } : q
    ))
  }

  const removeDraftOption = (qi, oi) => {
    setNewQuestions(prev => prev.map((q, i) => {
      if (i !== qi) return q
      if (q.options.length <= 2) { toast('Need at least 2 options'); return q }
      const opts = q.options.filter((_, idx) => idx !== oi)
      // shift correctOpt down if needed
      const correct = q.correctOpt > oi
        ? q.correctOpt - 1
        : q.correctOpt === oi ? 0 : q.correctOpt
      return { ...q, options: opts, correctOpt: correct }
    }))
  }

  const addDraftQuestion = () => {
    setNewQuestions(prev => [...prev, blankQuestion(activeTopic.topicId, activeTopic.topic)])
  }

  const removeDraftQuestion = (qi) => {
    setNewQuestions(prev => prev.filter((_, i) => i !== qi))
  }

  // ── Save questions to bank ────────────────────────────────────────────────
  const handleSaveQuestions = async () => {
    // Validate
    for (let i = 0; i < newQuestions.length; i++) {
      const q = newQuestions[i]
      if (!q.question.trim()) { toast.error(`Question ${i + 1}: question text is required`); return }
      if (q.options.some(o => !o.trim())) { toast.error(`Question ${i + 1}: all options must be filled`); return }
    }

    setSavingQs(true)
    try {
      // Payload matches QuestionBankQuestion schema exactly:
      // options is string[] (not objects), correctOpt is 0-based integer
      const payload = newQuestions.map(q => ({
        qno:        0,
        topicId:    q.topicId,
        topic:      q.topic,
        question:   q.question.trim(),
        options:    q.options.map(o => o.trim()),
        correctOpt: Number(q.correctOpt),
      }))
      await apiBankSaveQuestions(payload)
      toast.success(`Saved ${payload.length} question${payload.length !== 1 ? 's' : ''}!`)
      qc.invalidateQueries({ queryKey: ['bankQs', activeTopic.topicId] })
      setAddQsModal(false)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSavingQs(false)
    }
  }

  // ── Delete a single question ──────────────────────────────────────────────
  const handleDeleteQ = async (qno) => {
    if (!window.confirm('Delete this question?')) return
    setDeletingQ(qno)
    try {
      await apiBankDeleteQuestion(qno)
      toast.success('Question deleted')
      qc.invalidateQueries({ queryKey: ['bankQs', activeTopic.topicId] })
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeletingQ(null)
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">

        {/* Page header */}
        <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1 className="page-title">Question Bank</h1>
            <p className="page-subtitle">Manage reusable question topics and questions</p>
          </div>
          <button className="btn btn-primary" onClick={() => { setTopicForm({ topic: '', author: '' }); setAddTopicModal(true) }}>
            + New Topic
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '1.5rem', alignItems: 'start' }}>

          {/* ── Topics sidebar ── */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)', fontWeight: 700, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--muted)' }}>
              Topics ({topics.length})
            </div>
            {topicsLoading ? (
              <div style={{ padding: '2rem', textAlign: 'center' }}><div className="spinner" /></div>
            ) : topics.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--muted)', fontSize: '0.875rem' }}>
                No topics yet.<br />Create one to get started.
              </div>
            ) : (
              topics.map(t => (
                <div
                  key={t.topicId}
                  onClick={() => { setActiveTopic(t); setPage(0) }}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '0.75rem 1rem',
                    cursor: 'pointer',
                    borderBottom: '1px solid var(--border)',
                    background: activeTopic?.topicId === t.topicId ? 'var(--accent-light)' : 'transparent',
                    borderLeft: activeTopic?.topicId === t.topicId ? '3px solid var(--accent)' : '3px solid transparent',
                    transition: 'background 0.15s',
                  }}
                >
                  <div>
                    <div className="font-semibold" style={{ fontSize: '0.875rem' }}>{t.topic}</div>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>by {t.author}</div>
                  </div>
                  <button
                    className="btn-icon"
                    title="Delete topic"
                    disabled={deletingTopic === t.topicId}
                    onClick={(e) => { e.stopPropagation(); handleDeleteTopic(t) }}
                  >
                    {deletingTopic === t.topicId ? <span className="spinner spinner-sm" /> : '🗑'}
                  </button>
                </div>
              ))
            )}
          </div>

          {/* ── Questions panel ── */}
          <div>
            {!activeTopic ? (
              <div className="card empty-state">
                <div className="empty-icon">📚</div>
                <h3>Select a Topic</h3>
                <p>Pick a topic from the left to view and manage its questions.</p>
              </div>
            ) : (
              <>
                <div className="card mb-3" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h3 style={{ marginBottom: '0.1rem' }}>{activeTopic.topic}</h3>
                    <span className="text-muted text-sm">by {activeTopic.author}</span>
                  </div>
                  <button className="btn btn-primary btn-sm" onClick={openAddQs}>
                    + Add Questions
                  </button>
                </div>

                {qsLoading ? (
                  <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
                    <div className="spinner" />
                    <p className="text-muted mt-2">Loading questions…</p>
                  </div>
                ) : questions.length === 0 ? (
                  <div className="card empty-state">
                    <div className="empty-icon">❓</div>
                    <p>No questions in this topic yet.</p>
                    <button className="btn btn-primary btn-sm mt-2" onClick={openAddQs}>Add Questions</button>
                  </div>
                ) : (
                  <>
                    {questions.map((q, idx) => (
                      <div key={q.qno} className="card mb-2">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div className="question-number" style={{ marginBottom: '0.35rem' }}>
                            Q{(page * 10) + idx + 1}
                          </div>
                          <button
                            className="btn-icon"
                            title="Delete question"
                            disabled={deletingQ === q.qno}
                            onClick={() => handleDeleteQ(q.qno)}
                          >
                            {deletingQ === q.qno ? <span className="spinner spinner-sm" /> : '🗑'}
                          </button>
                        </div>
                        <div className="question-text mb-2">{q.question}</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                          {q.options?.map((opt, oi) => (
                            <div
                              key={oi}
                              style={{
                                display: 'flex', gap: '0.5rem', alignItems: 'center',
                                padding: '0.35rem 0.75rem',
                                borderRadius: '6px',
                                border: `1.5px solid ${q.correctOpt === oi ? 'var(--success)' : 'var(--border)'}`,
                                background: q.correctOpt === oi ? 'var(--success-light)' : 'transparent',
                                fontSize: '0.875rem',
                              }}
                            >
                              <span style={{ fontWeight: 700, color: q.correctOpt === oi ? 'var(--success)' : 'var(--muted)', minWidth: 18 }}>
                                {q.correctOpt === oi ? '✓' : String.fromCharCode(65 + oi)}
                              </span>
                              {opt}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', marginTop: '1rem' }}>
                        <button className="btn btn-ghost btn-sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>← Prev</button>
                        <span className="text-sm text-muted">Page {page + 1} / {totalPages}</span>
                        <button className="btn btn-ghost btn-sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>Next →</button>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* ══ Create Topic Modal ══ */}
        <Modal open={addTopicModal} onClose={() => setAddTopicModal(false)} title="Create Topic">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Topic Name *</label>
              <input
                className="form-input"
                placeholder="e.g. Data Structures, DBMS"
                value={topicForm.topic}
                onChange={e => setTopicForm(f => ({ ...f, topic: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Author</label>
              <input
                className="form-input"
                placeholder={user?.name || user?.email || ''}
                value={topicForm.author}
                onChange={e => setTopicForm(f => ({ ...f, author: e.target.value }))}
              />
            </div>
            <button className="btn btn-primary" onClick={handleSaveTopic} disabled={savingTopic}>
              {savingTopic ? <><span className="spinner spinner-sm" />&nbsp;Saving…</> : 'Create Topic'}
            </button>
          </div>
        </Modal>

        {/* ══ Add Questions Modal ══ */}
        <Modal
          open={addQsModal}
          onClose={() => setAddQsModal(false)}
          title={`Add Questions — ${activeTopic?.topic}`}
          size="xl"
        >
          <div style={{ maxHeight: '65vh', overflowY: 'auto', paddingRight: '0.25rem' }}>
            {newQuestions.map((q, qi) => (
              <div key={qi} className="card mb-3" style={{ position: 'relative' }}>

                {/* Question header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <span className="font-semibold text-sm">Question {qi + 1}</span>
                  {newQuestions.length > 1 && (
                    <button className="btn-icon" onClick={() => removeDraftQuestion(qi)}>🗑</button>
                  )}
                </div>

                {/* Question text */}
                <div className="form-group mb-3">
                  <label className="form-label">Question *</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    value={q.question}
                    onChange={e => updateDraftQ(qi, 'question', e.target.value)}
                    placeholder="Enter question text…"
                  />
                </div>

                {/* Options — dynamic */}
                <label className="form-label mb-1">
                  Options — click the radio to mark the correct answer
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  {q.options.map((opt, oi) => {
                    const isCorrect = q.correctOpt === oi
                    return (
                      <div
                        key={oi}
                        style={{
                          display: 'flex', gap: '0.5rem', alignItems: 'center',
                          padding: '0.5rem 0.75rem',
                          borderRadius: '8px',
                          border: `1.5px solid ${isCorrect ? 'var(--success)' : 'var(--border)'}`,
                          background: isCorrect ? 'var(--success-light)' : 'transparent',
                        }}
                      >
                        {/* Mark correct radio */}
                        <input
                          type="radio"
                          name={`correct-new-${qi}`}
                          checked={isCorrect}
                          onChange={() => updateDraftQ(qi, 'correctOpt', oi)}
                          title="Mark as correct"
                          style={{ accentColor: 'var(--success)', width: 16, height: 16, flexShrink: 0 }}
                        />
                        {/* Letter label */}
                        <span style={{ fontWeight: 700, fontSize: '0.8rem', width: 20, flexShrink: 0, color: isCorrect ? 'var(--success)' : 'var(--muted)' }}>
                          {String.fromCharCode(65 + oi)}
                        </span>
                        {/* Option text */}
                        <input
                          className="form-input"
                          style={{ flex: 1, border: 'none', background: 'transparent', padding: '0.2rem 0' }}
                          value={opt}
                          placeholder={`Option ${oi + 1}`}
                          onChange={e => updateDraftOpt(qi, oi, e.target.value)}
                        />
                        {/* Remove option */}
                        {q.options.length > 2 && (
                          <button
                            className="btn-icon"
                            style={{ fontSize: '0.75rem', color: 'var(--danger)' }}
                            onClick={() => removeDraftOption(qi, oi)}
                            title="Remove option"
                          >✕</button>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Add option button */}
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ fontSize: '0.8rem' }}
                  onClick={() => addDraftOption(qi)}
                >
                  + Add Option
                </button>

                {/* Correct indicator */}
                <div className="text-sm mt-2" style={{ color: 'var(--success)', fontWeight: 600 }}>
                  ✓ Correct: Option {String.fromCharCode(65 + q.correctOpt)} (index {q.correctOpt})
                </div>
              </div>
            ))}
          </div>

          {/* Footer actions */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-ghost btn-sm" onClick={addDraftQuestion}>
                + Add Another Question
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => setCsvModal(true)}>
                📥 Import from CSV
              </button>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-ghost" onClick={() => setAddQsModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSaveQuestions} disabled={savingQs}>
                {savingQs
                  ? <><span className="spinner spinner-sm" />&nbsp;Saving…</>
                  : `Save ${newQuestions.length} Question${newQuestions.length !== 1 ? 's' : ''}`}
              </button>
            </div>
          </div>
        </Modal>

      </main>

      {/* CSV Import Modal */}
      <CsvImportModal
        open={csvModal}
        onClose={() => setCsvModal(false)}
        onImport={handleCsvImport}
      />
    </div>
  )
}
