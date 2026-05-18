import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { apiLogin, getErrorMessage } from '../api/client'

export default function Login() {
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm()

  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])

  const onSubmit = async (data) => {
    try {
      const normalizedData = {
        ...data,
        email: data.email.toLowerCase().trim()
      }

      const res = await apiLogin(normalizedData)

      // Backend returns an object: { token: "eyJ...", role: "ADMIN" | "STAFF" }
      // Handle both shapes just in case:
      //   { token, role }  ← expected
      //   "eyJ..."         ← plain string fallback (old format)
      let tokenStr, role, name

      if (typeof res.data === 'string') {
        // Plain JWT string — decode payload to extract role
        tokenStr = res.data
        try {
          const payload = JSON.parse(atob(tokenStr.split('.')[1]))
          role = payload.role
            || (Array.isArray(payload.authorities) ? payload.authorities[0] : null)
            || (Array.isArray(payload.roles) ? payload.roles[0] : null)
            || 'STAFF'
          name = payload.name || payload.sub || data.email
        } catch {
          role = 'STAFF'
          name = data.email
        }
      } else {
        // Object response — use role directly from the response body
        tokenStr = res.data?.token || res.data?.jwt || res.data?.accessToken
        role = res.data?.role || res.data?.userRole || 'STAFF'
        name = res.data?.name || res.data?.username || data.email

        // Normalise role string — backend may send "ROLE_ADMIN" or "ADMIN"
        role = String(role).replace(/^ROLE_/i, '').toUpperCase()

        // If tokenStr is still missing, try decoding the JWT for extra fields
        if (tokenStr) {
          try {
            const payload = JSON.parse(atob(tokenStr.split('.')[1]))
            if (!name || name === data.email) {
              name = payload.name || payload.sub || data.email
            }
          } catch { }
        }
      }

      if (!tokenStr) {
        toast.error('Login failed: no token received from server.')
        return
      }

      login(tokenStr, { email: data.email, role, name })
      toast.success(`Welcome back! Logged in as ${role}.`)
      navigate('/dashboard')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg)',
      padding: '1rem',
    }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem', cursor: 'pointer' }}
          onClick={() => navigate('/')}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', marginBottom: '0.2rem' }}>
            QuizKrida
          </div>
          <div style={{
            fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent)',
            letterSpacing: '0.1em', textTransform: 'uppercase'
          }}>
            COCSIT College Staff Portal
          </div>
        </div>

        <div className="card card-lg">
          <h2 style={{ marginBottom: '0.25rem', fontSize: '1.4rem' }}>Staff / Admin Login</h2>
          <p className="text-muted mb-3" style={{ fontSize: '0.875rem' }}>
            Sign in with your college credentials.
          </p>

          <form onSubmit={handleSubmit(onSubmit)}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  className={`form-input ${errors.email ? 'error' : ''}`}
                  placeholder="you@cocsit.edu"
                  {...register('email', { required: 'Email is required' })}
                />
                {errors.email && <span className="form-error">{errors.email.message}</span>}
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  className={`form-input ${errors.password ? 'error' : ''}`}
                  placeholder="••••••••"
                  {...register('password', { required: 'Password is required' })}
                />
                {errors.password && <span className="form-error">{errors.password.message}</span>}
              </div>

              <button className="btn btn-primary btn-lg w-full" type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? <><span className="spinner spinner-sm" />&nbsp;Signing in…</>
                  : 'Sign In'}
              </button>
            </div>
          </form>

          <div className="divider" />
          <p className="text-center text-muted text-sm">
            Student?{' '}
            <span
              style={{ color: 'var(--accent)', cursor: 'pointer', fontWeight: 600 }}
              onClick={() => navigate('/')}
            >
              Attend a test →
            </span>
          </p>
        </div>
      </div>
    </div>
  )
}
