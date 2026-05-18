import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function ProtectedRoute({ children, adminOnly = false }) {
  const { isAuthenticated, isAdmin } = useAuth()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (adminOnly && !isAdmin) return (
    <div className="loading-screen">
      <div className="card" style={{maxWidth:400, textAlign:'center'}}>
        <div style={{fontSize:'2.5rem', marginBottom:'1rem'}}>🔒</div>
        <h2 style={{marginBottom:'0.5rem'}}>Admin Only</h2>
        <p className="text-muted">This area is restricted to administrators.</p>
      </div>
    </div>
  )
  return children
}
