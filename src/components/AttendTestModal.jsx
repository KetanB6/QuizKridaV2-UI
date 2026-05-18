import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import Modal from './Modal'
import { apiLoadQuiz, apiAttendance, apiMemberLogin, getErrorMessage } from '../api/client'

export default function AttendTestModal({ open, onClose, initialQuizId = '' }) {
  const [step, setStep] = useState(1)
  const [quiz, setQuiz] = useState(null)
  const [email, setEmail] = useState('')
  const [quizId, setQuizId] = useState(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const form1 = useForm()
  const form2 = useForm()

  const resetAll = () => {
    setStep(1); setQuiz(null); setEmail(''); setQuizId(null)
    form1.reset(); form2.reset()
  }
  const handleClose = () => { resetAll(); onClose() }

  // Prefill quizId from share link when modal opens
  useEffect(() => {
    if (open && initialQuizId) {
      form1.setValue('quizId', String(initialQuizId))
    }
  }, [open, initialQuizId])

  // ── Step 1: validate quiz ID + email ─────────────────────────────────────
  // The API spec says: send quizId + email; name and premium should be null.
  const onStep1 = async (data) => {
    setLoading(true)
    try {
      const res = await apiLoadQuiz({
        quizId: Number(data.quizId),
        email: data.email.trim(),
        name: null,
        premium: null,
      })
      const quizData = res.data
      setQuiz(quizData)
      setEmail(data.email.trim())
      setQuizId(Number(data.quizId))
      setStep(quizData.premium ? '2a' : '2b')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  // ── Step 2a: premium — password login ─────────────────────────────────────
  const onPremiumLogin = async (data) => {
    setLoading(true)
    try {
      await apiMemberLogin({ email, password: data.password })
      // Mark attendance — premium=true, name can be email for premium members
      await apiAttendance({
        quizId,
        email,
        name: email,
        premium: true,
      })
      toast.success('Verified! Starting test…')
      handleClose()
      navigate('/play', {
        state: { quizId, email, quiz, premium: true, studentInfo: { email } },
      })
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  // ── Step 2b: regular student info ─────────────────────────────────────────
  const onStudentInfo = async (data) => {
    setLoading(true)
    const fullName = `${data.firstName.trim()} ${data.middleName.trim()} ${data.lastName.trim()}`
    try {
      // Mark attendance — backend PlayQuizDTO only has quizId, name, email, premium
      await apiAttendance({
        quizId,
        email,
        name: fullName,
        premium: false,
      })
      toast.success('Attendance marked! Starting test…')
      handleClose()
      navigate('/play', {
        state: {
          quizId,
          email,
          quiz,
          premium: false,
          studentInfo: {
            firstName: data.firstName.trim(),
            middleName: data.middleName.trim(),
            lastName: data.lastName.trim(),
            email,
            studentClass: data.studentClass.trim(),
            division: data.division.trim(),
            rollNo: Number(data.rollNo),
          },
        },
      })
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={handleClose} title="Attend Test">

      {/* Step indicator */}
      <div className="steps mb-3">
        {[0, 1].map((i) => {
          const isStep1 = step === 1
          const isDone0 = step !== 1 && i === 0
          const isActive1 = (step === '2a' || step === '2b') && i === 1
          return (
            <div key={i} className={`step ${!isStep1 && i === 0 ? 'done' : ''} ${i === 0 && isStep1 ? 'active' : ''} ${isActive1 ? 'active' : ''}`}>
              <div className="step-circle">{isDone0 ? '✓' : i + 1}</div>
              {i < 1 && <div className="step-line" />}
            </div>
          )
        })}
      </div>

      {/* ── Step 1 ── */}
      {step === 1 && (
        <form onSubmit={form1.handleSubmit(onStep1)}>
          <div className="alert alert-info mb-3">
            Enter the Quiz ID shared by your instructor and your college email.
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Quiz ID</label>
              <input
                className={`form-input ${form1.formState.errors.quizId ? 'error' : ''}`}
                placeholder="e.g. 637283"
                inputMode="numeric"
                {...form1.register('quizId', {
                  required: 'Quiz ID is required',
                  validate: v => !isNaN(Number(v)) || 'Must be a number',
                })}
              />
              {form1.formState.errors.quizId && (
                <span className="form-error">{form1.formState.errors.quizId.message}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                className={`form-input ${form1.formState.errors.email ? 'error' : ''}`}
                placeholder="your@college.edu"
                {...form1.register('email', { required: 'Email is required' })}
              />
              {form1.formState.errors.email && (
                <span className="form-error">{form1.formState.errors.email.message}</span>
              )}
            </div>

            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading
                ? <><span className="spinner spinner-sm" />&nbsp;Checking…</>
                : 'Continue →'}
            </button>
          </div>
        </form>
      )}

      {/* ── Step 2a: Premium ── */}
      {step === '2a' && (
        <form onSubmit={form2.handleSubmit(onPremiumLogin)}>
          <div className="card card-sm mb-3"
            style={{ background: 'var(--accent-light)', border: 'none' }}>
            <div className="font-semibold" style={{ color: 'var(--accent)', fontSize: '0.9rem' }}>
              ⭐ {quiz?.quizTitle}
            </div>
            <div className="text-muted text-sm">Premium exam — member login required</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input className="form-input" value={email} disabled />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                className={`form-input ${form2.formState.errors.password ? 'error' : ''}`}
                placeholder="Your member password"
                autoComplete="current-password"
                {...form2.register('password', { required: 'Password is required' })}
              />
              {form2.formState.errors.password && (
                <span className="form-error">{form2.formState.errors.password.message}</span>
              )}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-ghost" type="button" onClick={() => setStep(1)}>← Back</button>
              <button className="btn btn-primary" style={{ flex: 1 }} type="submit" disabled={loading}>
                {loading
                  ? <><span className="spinner spinner-sm" />&nbsp;Verifying…</>
                  : 'Login & Start'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ── Step 2b: Regular student info ── */}
      {step === '2b' && (
        <form onSubmit={form2.handleSubmit(onStudentInfo)}>
          {quiz && (
            <div className="card card-sm mb-3"
              style={{ background: 'var(--accent-light)', border: 'none' }}>
              <div className="font-semibold" style={{ color: 'var(--accent)', fontSize: '0.9rem' }}>
                {quiz.quizTitle}
              </div>
              <div className="text-muted text-sm">By {quiz.author} · Quiz #{quiz.quizId}</div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            <div className="form-group">
              <label className="form-label">First Name *</label>
              <input
                className={`form-input ${form2.formState.errors.firstName ? 'error' : ''}`}
                {...form2.register('firstName', { required: 'Required' })}
              />
              {form2.formState.errors.firstName && (
                <span className="form-error">{form2.formState.errors.firstName.message}</span>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Middle Name *</label>
              <input
                className={`form-input ${form2.formState.errors.middleName ? 'error' : ''}`}
                {...form2.register('middleName', { required: 'Required' })}
              />
              {form2.formState.errors.middleName && (
                <span className="form-error">{form2.formState.errors.middleName.message}</span>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Last Name *</label>
              <input
                className={`form-input ${form2.formState.errors.lastName ? 'error' : ''}`}
                {...form2.register('lastName', { required: 'Required' })}
              />
              {form2.formState.errors.lastName && (
                <span className="form-error">{form2.formState.errors.lastName.message}</span>
              )}
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Email</label>
              <input className="form-input" value={email} disabled />
            </div>

            <div className="form-group">
              <label className="form-label">Roll No. *</label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                onKeyDown={(e) => {
                  // This physically blocks the user from typing '-' or 'e'
                  if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                    e.preventDefault();
                  }
                }}
                className={`form-input ${form2.formState.errors.rollNo ? 'error' : ''}`}
                {...form2.register('rollNo', { required: 'Required' })}
              />
              {form2.formState.errors.rollNo && (
                <span className="form-error">{form2.formState.errors.rollNo.message}</span>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Class *</label>
              <input
                className={`form-input ${form2.formState.errors.studentClass ? 'error' : ''}`}
                placeholder="e.g. BCA, BSc IT"
                {...form2.register('studentClass', { required: 'Required' })}
              />
              {form2.formState.errors.studentClass && (
                <span className="form-error">{form2.formState.errors.studentClass.message}</span>
              )}
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Division *</label>
              <input
                className={`form-input ${form2.formState.errors.division ? 'error' : ''}`}
                placeholder="e.g. A, B"
                {...form2.register('division', { required: 'Required' })}
              />
              {form2.formState.errors.division && (
                <span className="form-error">{form2.formState.errors.division.message}</span>
              )}
            </div>
          </div>

          <div className="alert alert-warning mb-3" style={{ fontSize: '0.8rem' }}>
            ⚠️ <strong>Anti-cheating:</strong> This test runs in fullscreen. Switching tabs 3 times auto-submits your test.
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn btn-ghost" type="button" onClick={() => setStep(1)}>← Back</button>
            <button className="btn btn-primary" style={{ flex: 1 }} type="submit" disabled={loading}>
              {loading
                ? <><span className="spinner spinner-sm" />&nbsp;Starting…</>
                : '🚀 Start Test'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}
