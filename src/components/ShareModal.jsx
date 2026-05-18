import { useState } from 'react'
import Modal from './Modal'
import toast from 'react-hot-toast'

export default function ShareModal({ open, onClose, quizId, quizTitle }) {
  const [copied, setCopied] = useState(false)

  // Don't compute anything until the modal is actually open with a valid quizId
  if (!open || !quizId) return null

  const joinUrl = `${window.location.origin}/?join=${quizId}`
  const qrSrc   = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=8&data=${encodeURIComponent(joinUrl)}`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl)
    } catch {
      const el = document.createElement('input')
      el.value = joinUrl
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
    }
    setCopied(true)
    toast.success('Link copied!')
    setTimeout(() => setCopied(false), 2500)
  }

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `Join: ${quizTitle}`, text: `Attend "${quizTitle}" on QuizKrida`, url: joinUrl })
      } catch { /* cancelled */ }
    } else {
      handleCopy()
    }
  }

  const handleClose = () => { setCopied(false); onClose?.() }

  return (
    <Modal open={open} onClose={handleClose} title="Share Quiz">
      <div style={{ textAlign: 'center' }}>

        <div style={{ marginBottom: '1.25rem' }}>
          <div className="badge badge-blue" style={{ fontSize: '0.8rem', marginBottom: '0.4rem' }}>
            Quiz #{quizId}
          </div>
          <div className="font-semibold" style={{ fontSize: '1rem' }}>{quizTitle}</div>
        </div>

        {/* QR Code */}
        <div className="share-qr-wrap">
          <img src={qrSrc} alt={`QR code for quiz ${quizId}`} className="share-qr" />
        </div>

        <p className="text-muted" style={{ fontSize: '0.82rem', margin: '0.75rem 0 1.25rem' }}>
          Students scan the QR or use the link below
        </p>

        {/* Link row */}
        <div className="share-link-row">
          <span className="share-link-text">{joinUrl}</span>
          <button
            className={`btn btn-sm ${copied ? 'btn-success' : 'btn-primary'}`}
            onClick={handleCopy}
            style={{ flexShrink: 0 }}
          >
            {copied ? '✅ Copied' : '📋 Copy'}
          </button>
        </div>

        {/* Extra share options */}
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginTop: '1rem', flexWrap: 'wrap' }}>
          {typeof navigator.share === 'function' && (
            <button className="btn btn-secondary btn-sm" onClick={handleShare}>📤 Share</button>
          )}
          <a
            className="btn btn-ghost btn-sm"
            href={`https://wa.me/?text=${encodeURIComponent(`Join quiz "${quizTitle}" on QuizKrida: ${joinUrl}`)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            💬 WhatsApp
          </a>
        </div>

      </div>
    </Modal>
  )
}
