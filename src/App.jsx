import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { useState, useEffect, useCallback } from 'react'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import CreateTest from './pages/CreateTest'
import PreviewQuiz from './pages/PreviewQuiz'
import Play from './pages/Play'
import ManageStaff from './pages/ManageStaff'
import ManageMembers from './pages/ManageMembers'
import ManageBank from './pages/ManageBank'
import ManageGallery from './pages/ManageGallery'
import EditTest from './pages/EditTest'
import LogoAnimation from './pages/LogoAnimation'

const MIN_SPLASH_MS = 3000 // minimum time logo is visible

// ── Splash wrapper ─────────────────────────────────────────────────────────
function SplashScreen({ onDone }) {
  const [fadeOut, setFadeOut] = useState(false)

  // Called when BOTH page is ready AND min time has passed
  const dismiss = useCallback(() => {
    setFadeOut(true)
    setTimeout(onDone, 600) // wait for fade-out transition
  }, [onDone])

  useEffect(() => {
    const startTime = Date.now()

    const handleReady = () => {
      const elapsed = Date.now() - startTime
      const remaining = Math.max(0, MIN_SPLASH_MS - elapsed)
      setTimeout(dismiss, remaining)
    }

    // If DOM is already loaded (fast cache hit), fire immediately
    if (document.readyState === 'complete') {
      handleReady()
    } else {
      window.addEventListener('load', handleReady, { once: true })
    }

    return () => window.removeEventListener('load', handleReady)
  }, [dismiss])

  return (
    <div  style={{
      position: "fixed",
      top: 0,
      left: 0,
      width: "100vw",
      height: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "var(--bg, #ffffff)",
      zIndex: 9999,
    }}>
       <LogoAnimation />
    </div>
  )
}

// ── Main App ───────────────────────────────────────────────────────────────
export default function App() {
  const [showSplash, setShowSplash] = useState(true)

  return (
    <>
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}

      <div style={{
        opacity: showSplash ? 0 : 1,
        transition: 'opacity 0.6s ease',
      }}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/play" element={<Play />} />

            {/* Protected routes */}
            <Route path="/dashboard" element={
              <ProtectedRoute><Dashboard /></ProtectedRoute>
            } />
            <Route path="/dashboard/create" element={
              <ProtectedRoute><CreateTest /></ProtectedRoute>
            } />
            <Route path="/dashboard/edit/:quizId" element={
              <ProtectedRoute><EditTest /></ProtectedRoute>
            } />
            <Route path="/dashboard/preview/:quizId" element={
              <ProtectedRoute><PreviewQuiz /></ProtectedRoute>
            } />

            {/* Admin-only routes */}
            <Route path="/manage/staff" element={
              <ProtectedRoute adminOnly><ManageStaff /></ProtectedRoute>
            } />
            <Route path="/manage/members" element={
              <ProtectedRoute adminOnly><ManageMembers /></ProtectedRoute>
            } />

            {/* Staff + Admin routes */}
            <Route path="/manage/bank" element={
              <ProtectedRoute><ManageBank /></ProtectedRoute>
            } />
            <Route path="/manage/gallery" element={
              <ProtectedRoute adminOnly><ManageGallery /></ProtectedRoute>
            } />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </div>
    </>
  )
}