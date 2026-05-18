import { createContext, useContext, useState, useCallback } from 'react'

const AuthContext = createContext(null)

// Normalise role string regardless of how backend/JWT sends it
// "ROLE_ADMIN" → "ADMIN",  "admin" → "ADMIN",  "STAFF" → "STAFF"
function normaliseRole(role) {
  if (!role) return 'STAFF'
  return String(role).replace(/^ROLE_/i, '').toUpperCase()
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('qk_token'))
  const [user, setUser] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('qk_user') || 'null')
      if (stored) stored.role = normaliseRole(stored.role)
      return stored
    } catch { return null }
  })

  const login = useCallback((tokenStr, userInfo) => {
    const normalised = { ...userInfo, role: normaliseRole(userInfo?.role) }
    localStorage.setItem('qk_token', tokenStr)
    localStorage.setItem('qk_user', JSON.stringify(normalised))
    setToken(tokenStr)
    setUser(normalised)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('qk_token')
    localStorage.removeItem('qk_user')
    setToken(null)
    setUser(null)
  }, [])

  const isAdmin         = user?.role === 'ADMIN'
  const isStaff         = user?.role === 'STAFF' || isAdmin
  const isAuthenticated = !!token

  return (
    <AuthContext.Provider value={{ token, user, login, logout, isAdmin, isStaff, isAuthenticated }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
