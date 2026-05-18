import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Header() {
  const { isAuthenticated, logout, user } = useAuth()
  const navigate = useNavigate()

  return (
    <header className="header">
      <div className="container">
        <div className="header-inner">
          <div className="logo" onClick={() => navigate('/')}>
            <span className="logo-title">QuizKrida</span>
            <span className="logo-subtitle">Assessment Platform</span>
          </div>
          <div className="flex items-center gap-1">
            {isAuthenticated ? (
              <>
                {/* Name hidden on very small screens */}
                <span className="header-user-name text-muted text-sm">
                  👤 {user?.name || user?.email}
                </span>
                <button className="btn btn-ghost btn-sm" onClick={() => navigate('/dashboard')}>
                  Dashboard
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => { logout(); navigate('/') }}>
                  Logout
                </button>
              </>
            ) : (
              <button className="btn btn-secondary btn-sm" onClick={() => navigate('/login')}>
                User Login →
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
