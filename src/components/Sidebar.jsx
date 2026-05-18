import { useState } from 'react'
import toast from 'react-hot-toast'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiDeleteUserAccount } from '../api/client'

export default function Sidebar() {
  const navigate  = useNavigate()
  const location  = useLocation()
  const { isAdmin, logout, user } = useAuth()
  const [open,          setOpen]          = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting,      setDeleting]      = useState(false)


  const close = () => setOpen(false)

  const link = (path, icon, label) => {
    const active = location.pathname === path || location.pathname.startsWith(path + '/')
    return (
      <button
        key={path}
        className={`sidebar-link ${active ? 'active' : ''}`}
        onClick={() => { navigate(path); close() }}
      >
        <span className="sidebar-icon">{icon}</span>
        <span className="sidebar-link-label">{label}</span>
      </button>
    )
  }

  const handleDeleteAccount = async () => {
    setDeleting(true)
    try {
      await apiDeleteUserAccount()
      toast.success('Account deleted.')
      logout()
      navigate('/')
    } catch {
      toast.error('Failed to delete account.')
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  const navContent = (
    <>
      <span className="sidebar-label">Main</span>
      {link('/dashboard',        '📊', 'Dashboard')}
      {link('/dashboard/create', '➕', 'Create Test')}

      <span className="sidebar-label">Manage</span>
      {link('/manage/bank',    '📚', 'Question Bank')}
      {isAdmin && link('/manage/gallery', '🖼️', 'Image Gallery')}
      {isAdmin && link('/manage/staff',   '👥', 'Users')}
      {isAdmin && link('/manage/members', '🎓', 'Premium Members')}
    </>
  )

  return (
    <>
      {/* ── Mobile topbar ─────────────────────────────────── */}
      <div className="mobile-topbar">
        <div className="logo" onClick={() => { navigate('/'); close() }} style={{ cursor: 'pointer' }}>
          <span className="logo-title" style={{ fontSize: '1.1rem' }}>QuizKrida</span>
          <span className="logo-subtitle">Assessment Platform</span>
        </div>
        <button
          className="hamburger-btn"
          onClick={() => setOpen(v => !v)}
          aria-label="Open menu"
        >
          <span className={`hamburger-icon ${open ? 'open' : ''}`}>
            <span /><span /><span />
          </span>
        </button>
      </div>

      {/* ── Mobile drawer overlay ──────────────────────────── */}
      {open && (
        <div className="drawer-overlay" onClick={close} />
      )}
      <div className={`drawer ${open ? 'drawer-open' : ''}`}>
        <div className="drawer-header">
          <div>
            <div className="font-semibold text-sm" style={{ marginBottom: '0.1rem' }}>{user?.name}</div>
            <div className="text-muted" style={{ fontSize: '0.72rem' }}>{user?.role}</div>
          </div>
          <button className="btn-icon" onClick={close}>✕</button>
        </div>
        <div className="drawer-nav">
          {navContent}
        </div>
        <div className="drawer-footer">
          <button
            className="btn btn-ghost btn-sm w-full"
            onClick={() => { logout(); navigate('/'); close() }}
          >
            Sign out
          </button>
          {!confirmDelete ? (
            <button
              className="btn btn-sm w-full"
              style={{ marginTop: '0.4rem', color: 'var(--danger)', border: '1px solid var(--danger)', background: 'transparent' }}
              onClick={() => setConfirmDelete(true)}
            >
              🗑 Delete Account
            </button>
          ) : (
            <div style={{ marginTop: '0.5rem', background: 'var(--danger-light)', border: '1px solid var(--danger)', borderRadius: 'var(--radius-sm)', padding: '0.6rem 0.75rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 600, marginBottom: '0.5rem' }}>
                Delete your account permanently?
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', width: '100%' }}>
                <button className="btn btn-danger btn-sm" style={{ flex: 1, fontSize: '0.72rem', minWidth: 0, padding: '0.35rem 0.4rem' }} onClick={handleDeleteAccount} disabled={deleting}>
                  {deleting ? <span className="spinner spinner-sm" /> : 'Yes, Delete'}
                </button>
                <button className="btn btn-ghost btn-sm" style={{ flex: 1, fontSize: '0.72rem', minWidth: 0, padding: '0.35rem 0.4rem' }} onClick={() => setConfirmDelete(false)} disabled={deleting}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Desktop sidebar ───────────────────────────────── */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="logo" onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>
            <span className="logo-title" style={{ fontSize: '1.15rem' }}>QuizKrida</span>
            <span className="logo-subtitle">Assessment Platform</span>
          </div>
        </div>

        {navContent}

        <div style={{ flex: 1 }} />
        <div className="divider" />
        <div style={{ padding: '0.5rem 0.75rem' }}>
          <div
            className="text-sm font-semibold"
            style={{ marginBottom: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >{user?.name}</div>
          <div className="text-muted" style={{ fontSize: '0.75rem', marginBottom: '0.75rem' }}>{user?.role}</div>
          <button className="btn btn-ghost btn-sm w-full" onClick={() => { logout(); navigate('/') }}>
            Sign out
          </button>
          {!confirmDelete ? (
            <button
              className="btn btn-sm w-full"
              style={{ marginTop: '0.4rem', color: 'var(--danger)', border: '1px solid var(--danger)', background: 'transparent' }}
              onClick={() => setConfirmDelete(true)}
            >
              🗑 Delete Account
            </button>
          ) : (
            <div style={{ marginTop: '0.5rem', background: 'var(--danger-light)', border: '1px solid var(--danger)', borderRadius: 'var(--radius-sm)', padding: '0.6rem 0.75rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 600, marginBottom: '0.5rem' }}>
                Delete your account permanently?
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', width: '100%' }}>
                <button
                  className="btn btn-danger btn-sm"
                  style={{ flex: 1, fontSize: '0.72rem', minWidth: 0, padding: '0.35rem 0.4rem' }}
                  onClick={handleDeleteAccount}
                  disabled={deleting}
                >
                  {deleting ? <span className="spinner spinner-sm" /> : 'Yes, Delete'}
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ flex: 1, fontSize: '0.72rem', minWidth: 0, padding: '0.35rem 0.4rem' }}
                  onClick={() => setConfirmDelete(false)}
                  disabled={deleting}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
