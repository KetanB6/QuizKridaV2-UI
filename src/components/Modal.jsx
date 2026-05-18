import { useEffect } from 'react'

export default function Modal({ open, onClose, title, children, size = '' }) {
  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden'
    else document.body.style.overflow = ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  if (!open) return null

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${size ? 'modal-' + size : ''} animate-slide`}>
        {title && (
          <div className="modal-header">
            <h3 className="modal-title">{title}</h3>
            {onClose && <button className="modal-close" onClick={onClose}>✕</button>}
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
