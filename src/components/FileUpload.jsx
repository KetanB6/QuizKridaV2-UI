import { useRef, useState } from 'react'

function resolveServerPath(src) {
  if (!src) return null
  if (src.startsWith('http') || src.startsWith('blob:') || src.startsWith('/')) return src
  return '/' + src
}

/**
 * FileUpload — pick → preview → explicit Upload button → clean state.
 *
 * States:
 *   idle          : no image at all — shows dashed pick zone
 *   pending       : user picked a file, blob preview shown, Upload + Remove buttons visible
 *   uploaded      : serverSrc is set, no pending file — shows compact "click to replace" label only
 *
 * Props:
 *   onUpload(file)  async, called on Upload click. Parent does API call + stores server path.
 *   serverSrc       server path controlled by parent (set after successful upload)
 *   onRemove()      called when Remove is clicked (clears serverSrc in parent)
 *   label           placeholder text when idle
 */
export default function FileUpload({ onUpload, serverSrc = null, onRemove, label = 'Choose image' }) {
  const inputRef                      = useRef(null)
  const [pendingFile, setPendingFile] = useState(null)
  const [pendingBlob, setPendingBlob] = useState(null)
  const [uploading,   setUploading]   = useState(false)
  const [error,       setError]       = useState(null)

  const hasPending  = !!pendingFile
  const hasUploaded = !!serverSrc && !hasPending  // clean uploaded state

  const handlePick = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (pendingBlob) URL.revokeObjectURL(pendingBlob)
    setPendingFile(file)
    setPendingBlob(URL.createObjectURL(file))
    setError(null)
    e.target.value = ''
  }

  const handleUpload = async () => {
    if (!pendingFile || !onUpload) return
    setUploading(true)
    setError(null)
    try {
      await onUpload(pendingFile)
      // Upload done — clear pending, parent now owns serverSrc
      URL.revokeObjectURL(pendingBlob)
      setPendingFile(null)
      setPendingBlob(null)
    } catch {
      setError('Upload failed — try again.')
    } finally {
      setUploading(false)
    }
  }

  const handleRemove = (e) => {
    e.stopPropagation()
    if (pendingBlob) URL.revokeObjectURL(pendingBlob)
    setPendingFile(null)
    setPendingBlob(null)
    setError(null)
    onRemove?.()
  }

  // ── UPLOADED (clean) state — just a compact replace button, no preview bar ──
  if (hasUploaded) {
    return (
      <div className="file-upload-wrapper">
        <label className="file-upload-label has-file">
          <input type="file" accept="image/*" className="file-upload-input" onChange={handlePick} />
          <span className="upload-icon">✅</span>
          <span className="upload-text">Image saved — click to replace</span>
        </label>
      </div>
    )
  }

  // ── PENDING state — show blob preview + Upload / Remove buttons ──
  if (hasPending) {
    return (
      <div className="file-upload-wrapper">
        <div className="img-preview-wrap">
          <img src={pendingBlob} alt="preview" className="img-preview" />
          <div className="img-preview-actions">
            <button
              type="button"
              className="btn btn-primary img-upload-btn"
              onClick={handleUpload}
              disabled={uploading}
            >
              {uploading ? <><span className="spinner spinner-sm" /> Uploading…</> : '☁️ Upload'}
            </button>
            <button
              type="button"
              className="btn btn-ghost img-upload-btn"
              onClick={handleRemove}
              disabled={uploading}
            >
              ✕ Cancel
            </button>
          </div>
          {!uploading && (
            <div style={{ fontSize: '0.72rem', color: 'var(--warning)', fontWeight: 600, marginTop: '0.25rem' }}>
              ⚠️ Click Upload to save
            </div>
          )}
          {error && (
            <div style={{ fontSize: '0.72rem', color: 'var(--danger)', marginTop: '0.2rem' }}>{error}</div>
          )}
        </div>
      </div>
    )
  }

  // ── IDLE state — dashed pick zone ──
  return (
    <div className="file-upload-wrapper">
      <label className="file-upload-label">
        <input type="file" accept="image/*" className="file-upload-input" onChange={handlePick} />
        <span className="upload-icon">📎</span>
        <span className="upload-text">{label}</span>
      </label>
    </div>
  )
}
