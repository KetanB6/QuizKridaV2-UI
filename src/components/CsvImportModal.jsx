import { useRef, useState } from 'react'
import Modal from './Modal'
import { parseQuestionCSV, CSV_EXAMPLE } from '../utils/csvImport'

/**
 * CsvImportModal — shared component for importing questions via CSV.
 *
 * Props:
 *   open          boolean
 *   onClose()     close handler
 *   onImport(rows) called with parsed [{question, options[], correctOpt}]
 *                  parent does dedup / format conversion
 */
export default function CsvImportModal({ open, onClose, onImport }) {
  const fileRef              = useRef(null)
  const [preview,  setPreview]  = useState(null)   // { rows, errors } after parse
  const [fileName, setFileName] = useState('')
  const [showExample, setShowExample] = useState(false)

  const reset = () => { setPreview(null); setFileName('') }

  const handleFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (ev) => {
      const result = parseQuestionCSV(ev.target.result)
      setPreview(result)
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleImport = () => {
    if (!preview?.rows?.length) return
    onImport(preview.rows)
    reset()
    onClose()
  }

  const handleClose = () => { reset(); onClose() }

  return (
    <Modal open={open} onClose={handleClose} title="📥 Import Questions from CSV" size="lg">

      {/* ── Format explanation ── */}
      <div className="alert alert-info mb-3">
        <span>ℹ️</span>
        <div>
          <strong>Standard CSV format.</strong> Each row = one question.<br />
          <code style={{ fontSize: '0.78rem' }}>Question, Option1, Option2, ..., CorrectOption</code><br />
          <span style={{ fontSize: '0.8rem' }}>
            The <strong>last column</strong> is the correct answer — it must exactly match one of your options (case-insensitive).
            Use quotes around fields that contain commas.
            The first row can be a header — it will be skipped automatically.
          </span>
        </div>
      </div>

      {/* ── Example toggle ── */}
      <button
        className="btn btn-ghost btn-sm mb-3"
        onClick={() => setShowExample(v => !v)}
      >
        {showExample ? '▲ Hide Example' : '▼ Show Example CSV'}
      </button>

      {showExample && (
        <div style={{ position: 'relative', marginBottom: '1rem' }}>
          <pre style={{
            background: 'var(--bg-alt)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.85rem 1rem',
            fontSize: '0.78rem',
            lineHeight: 1.6,
            overflowX: 'auto',
            color: 'var(--text-soft)',
            margin: 0,
          }}>{CSV_EXAMPLE}</pre>
          <button
            className="btn btn-ghost btn-sm"
            style={{ position: 'absolute', top: 6, right: 6, fontSize: '0.7rem' }}
            onClick={() => {
              const a = document.createElement('a')
              a.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(CSV_EXAMPLE)
              a.download = 'questions-example.csv'
              a.click()
            }}
          >⬇ Download</button>
        </div>
      )}

      {/* ── File picker ── */}
      <div className="form-group mb-3">
        <label className="form-label">Select CSV file</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            style={{ display: 'none' }}
            onChange={handleFile}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => fileRef.current?.click()}
          >
            📎 Choose File
          </button>
          {fileName
            ? <span className="text-sm" style={{ color: 'var(--success)', fontWeight: 600 }}>📄 {fileName}</span>
            : <span className="text-muted text-sm">No file chosen</span>
          }
        </div>
      </div>

      {/* ── Parse results ── */}
      {preview && (
        <div className="animate-slide">
          {/* Valid rows */}
          {preview.rows.length > 0 && (
            <div className="alert alert-success mb-2">
              <span>✅</span>
              <span><strong>{preview.rows.length} question{preview.rows.length !== 1 ? 's' : ''}</strong> parsed successfully and ready to import.</span>
            </div>
          )}

          {/* Errors */}
          {preview.errors.length > 0 && (
            <div className="alert alert-warning mb-2" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.4rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <span>⚠️</span>
                <strong>{preview.errors.length} row{preview.errors.length !== 1 ? 's' : ''} skipped due to errors:</strong>
              </div>
              <ul style={{ margin: '0 0 0 1.5rem', padding: 0, fontSize: '0.8rem', lineHeight: 1.6 }}>
                {preview.errors.map((e, i) => (
                  <li key={i}>Line {e.line}: {e.msg}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Preview table of valid rows */}
          {preview.rows.length > 0 && (
            <div className="table-wrap mb-3" style={{ maxHeight: 260, overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Question</th>
                    <th>Options</th>
                    <th>Correct</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r, i) => (
                    <tr key={i}>
                      <td style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>{i + 1}</td>
                      <td style={{ maxWidth: 220 }}>{r.question}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                        {r.options.map((o, oi) => (
                          <span key={oi} style={{
                            display: 'inline-block',
                            background: oi === r.correctOpt ? 'var(--success-light)' : 'var(--bg-alt)',
                            color: oi === r.correctOpt ? 'var(--success)' : 'inherit',
                            borderRadius: 4, padding: '0.1rem 0.4rem',
                            margin: '0.1rem',
                            fontWeight: oi === r.correctOpt ? 700 : 400,
                            fontSize: '0.75rem',
                          }}>{o}</span>
                        ))}
                      </td>
                      <td style={{ color: 'var(--success)', fontWeight: 600, fontSize: '0.8rem' }}>
                        {r.options[r.correctOpt]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Footer ── */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
        <button className="btn btn-ghost" onClick={handleClose}>Cancel</button>
        <button
          className="btn btn-primary"
          onClick={handleImport}
          disabled={!preview?.rows?.length}
        >
          ✅ Import {preview?.rows?.length ? `${preview.rows.length} Question${preview.rows.length !== 1 ? 's' : ''}` : ''}
        </button>
      </div>
    </Modal>
  )
}
