import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import Sidebar from '../components/Sidebar'
import Modal from '../components/Modal'
import { useForm } from 'react-hook-form'
import { apiStaffList, apiAdminList, apiDeleteUser, apiRegister, getErrorMessage } from '../api/client'

export default function ManageStaff() {
  const queryClient = useQueryClient()
  const navigate    = useNavigate()
  const [addModal,   setAddModal]   = useState(false)
  const [deletingEmail, setDeletingEmail] = useState(null)
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm()

  const { data: staff,  isLoading: staffLoading  } = useQuery({
    queryKey: ['staff'],
    queryFn:  () => apiStaffList().then(r => r.data),
  })
  const { data: admins, isLoading: adminsLoading } = useQuery({
    queryKey: ['admins'],
    queryFn:  () => apiAdminList().then(r => r.data),
  })

  // API returns Map<email, name> as a plain object
  const toEntries = (obj) => obj ? Object.entries(obj) : []

  const handleDelete = async (email) => {
    if (!window.confirm(`Delete user ${email}? This cannot be undone.`)) return
    setDeletingEmail(email)
    try {
      await apiDeleteUser(email)
      queryClient.invalidateQueries({ queryKey: ['staff'] })
      toast.success('User deleted')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeletingEmail(null)
    }
  }

  const onAdd = async (data) => {
    try {
      await apiRegister({ ...data, id: null })
      queryClient.invalidateQueries({ queryKey: ['staff'] })
      toast.success('User registered!')
      reset()
      setAddModal(false)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  // Navigate to dashboard filtered to a specific staff member's email.
  // Dashboard uses ?email= query param, so we pass it via location state.
  const viewDashboard = (email, name) => {
    navigate('/dashboard', { state: { viewAs: email, viewAsName: name } })
  }

  const UserTable = ({ entries, role = 'STAFF', showDelete = false, showDashboard = false }) => (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            {(showDashboard || showDelete) && <th style={{ textAlign: 'right' }}>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {entries.length === 0 && (
            <tr>
              <td colSpan={showDashboard || showDelete ? 4 : 3}
                  style={{ textAlign: 'center', color: 'var(--muted)', padding: '1.5rem' }}>
                No entries
              </td>
            </tr>
          )}
          {entries.map(([email, name]) => (
            <tr key={email}>
              <td style={{ fontWeight: 500 }}>{name}</td>
              <td style={{ color: 'var(--muted)', fontSize: '0.875rem' }}>{email}</td>
              <td>
                <span className={`badge ${role === 'ADMIN' ? 'badge-blue' : 'badge-green'}`}>
                  {role}
                </span>
              </td>
              {(showDashboard || showDelete) && (
                <td style={{ textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                    {showDashboard && (
                      <button
                        className="btn btn-ghost btn-sm"
                        title={`View ${name}'s dashboard`}
                        onClick={() => viewDashboard(email, name)}
                        style={{ fontSize: '0.8rem' }}
                      >
                        📊 Dashboard
                      </button>
                    )}
                    {showDelete && (
                      <button
                        className="btn-icon"
                        title={`Delete ${name}`}
                        disabled={deletingEmail === email}
                        onClick={() => handleDelete(email)}
                      >
                        {deletingEmail === email
                          ? <span className="spinner spinner-sm" />
                          : '🗑'}
                      </button>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">

        <div className="page-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h1 className="page-title">Manage Staff</h1>
              <p className="page-subtitle">
                Add, view, and remove staff accounts. Click <strong>Dashboard</strong> to browse
                any staff member's tests.
              </p>
            </div>
            <button className="btn btn-primary" onClick={() => setAddModal(true)}>
              + Add User
            </button>
          </div>
        </div>

        {/* Admins table — no delete, no dashboard (admins manage themselves) */}
        <div className="card mb-3">
          <h3 style={{ marginBottom: '1rem' }}>
            Admins
            {adminsLoading && <span className="spinner spinner-sm" style={{ marginLeft: '0.5rem' }} />}
          </h3>
          <UserTable entries={toEntries(admins)} role="ADMIN" />
        </div>

        {/* Staff table — delete + view dashboard */}
        <div className="card">
          <h3 style={{ marginBottom: '1rem' }}>
            Staff Members
            {staffLoading && <span className="spinner spinner-sm" style={{ marginLeft: '0.5rem' }} />}
          </h3>
          <UserTable
            entries={toEntries(staff)}
            role="STAFF"
            showDelete
            showDashboard
          />
        </div>

      </main>

      {/* Add User modal */}
      <Modal open={addModal} onClose={() => { setAddModal(false); reset() }} title="Add User">
        <form onSubmit={handleSubmit(onAdd)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input
                className={`form-input ${errors.name ? 'error' : ''}`}
                placeholder="e.g. Dr. Priya Sharma"
                {...register('name', { required: 'Name is required' })}
              />
              {errors.name && <span className="form-error">{errors.name.message}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">Email *</label>
              <input
                type="email"
                className={`form-input ${errors.email ? 'error' : ''}`}
                placeholder="staff@cocsit.edu"
                {...register('email', { required: 'Email is required' })}
              />
              {errors.email && <span className="form-error">{errors.email.message}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">Password *</label>
              <input
                type="password"
                className={`form-input ${errors.password ? 'error' : ''}`}
                placeholder="Temporary password"
                {...register('password', { required: 'Password is required' })}
              />
              {errors.password && <span className="form-error">{errors.password.message}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">Role</label>
              <select className="form-select" {...register('role')}>
                <option value="STAFF">Staff</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
            <button className="btn btn-primary" type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? <><span className="spinner spinner-sm" />&nbsp;Adding…</>
                : 'Add User'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
