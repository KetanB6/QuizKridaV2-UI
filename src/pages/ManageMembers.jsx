import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useForm } from 'react-hook-form'
import Sidebar from '../components/Sidebar'
import Modal from '../components/Modal'
import { apiBatches } from '../api/client'
import {
  apiMembersList, apiRegisterMember, apiActivateMember,
  apiDeactivateMember, apiChangeBatch, apiDeleteMember, getErrorMessage
} from '../api/client'

export default function ManageMembers() {
  const queryClient = useQueryClient()
  const [batch, setBatch] = useState('2024')
  const [addModal, setAddModal] = useState(false)
  const [batchModal, setBatchModal] = useState(null) // { email }
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm()
  const batchForm = useForm()
  const [batchesModal, setBatchesModal] = useState(false)

  const { data: batches } = useQuery({
    queryKey: ['batches'],
    queryFn: () => apiBatches().then(r => r.data),
    enabled: batchesModal
  })

  const { data: members, isLoading } = useQuery({
    queryKey: ['members', batch],
    queryFn: () => apiMembersList(batch).then(r => r.data),
  })

  const invalidate = () => queryClient.invalidateQueries(['members', batch])

  const onAdd = async (data) => {
    try {
      await apiRegisterMember({ ...data, rollNo: Number(data.rollNo), accountStatus: true, id: null, joinDate: null })
      invalidate(); toast.success('Member registered!'); reset(); setAddModal(false)
    } catch (err) { toast.error(getErrorMessage(err)) }
  }

  const handleActivate = async (email) => {
    try { await apiActivateMember(email); invalidate(); toast.success('Activated') }
    catch (err) { toast.error(getErrorMessage(err)) }
  }
  const handleDeactivate = async (email) => {
    try { await apiDeactivateMember(email); invalidate(); toast.success('Deactivated') }
    catch (err) { toast.error(getErrorMessage(err)) }
  }
  const handleDelete = async (email) => {
    if (!confirm(`Delete member ${email}?`)) return
    try { await apiDeleteMember(email); invalidate(); toast.success('Deleted') }
    catch (err) { toast.error(getErrorMessage(err)) }
  }
  const onChangeBatch = async (data) => {
    try {
      await apiChangeBatch(data.newBatch, batchModal.email)
      invalidate(); toast.success('Batch changed'); setBatchModal(null)
    } catch (err) { toast.error(getErrorMessage(err)) }
  }

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        <div className="page-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h1 className="page-title">Premium Members</h1>
              <p className="page-subtitle">Manage student members by batch.</p>
            </div>
            <button className="btn btn-primary" onClick={() => setAddModal(true)}>+ Register Member</button>
          </div>
        </div>

        {/* <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '1.5rem' }}>
          <label className="form-label" style={{ margin: 0 }}>Batch:</label>
          <input className="form-input" style={{ width: 120 }} value={batch} onChange={e => setBatch(e.target.value)} placeholder="2024" />
        </div> */}

        {/* this */}

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '1.5rem' }}>
          <label className="form-label" style={{ margin: 0 }}>Batch:</label>

          <input
            className="form-input"
            style={{ width: 120 }}
            value={batch}
            onChange={e => setBatch(e.target.value)}
            placeholder="2024"
          />

          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setBatchesModal(true)}
          >
            View Batches
          </button>
        </div>

        {/* this */}

        {isLoading ? (
          <div className="loading-screen" style={{ height: 'auto', padding: '2rem' }}><div className="spinner" /></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th><th>Email</th><th>Class</th><th>Roll No</th><th>Batch</th><th>Status</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(members || []).map(m => (
                  <tr key={m.email}>
                    <td>{m.participantName}</td>
                    <td>{m.email}</td>
                    <td>{m.studentClass} {m.division}</td>
                    <td>{m.rollNo}</td>
                    <td>{m.batchName}</td>
                    <td>
                      <span className={`badge ${m.accountStatus ? 'badge-green' : 'badge-red'}`}>
                        {m.accountStatus ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        {m.accountStatus
                          ? <button className="btn btn-ghost btn-sm" onClick={() => handleDeactivate(m.email)}>Deactivate</button>
                          : <button className="btn btn-success btn-sm" onClick={() => handleActivate(m.email)}>Activate</button>
                        }
                        <button className="btn btn-ghost btn-sm" onClick={() => { setBatchModal({ email: m.email }); batchForm.reset() }}>Batch</button>
                        <button className="btn-icon" onClick={() => handleDelete(m.email)}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!members?.length && (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: '2rem' }}>No members in this batch</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Add Member Modal */}
      <Modal open={addModal} onClose={() => setAddModal(false)} title="Register Member">
        <form onSubmit={handleSubmit(onAdd)}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Full Name</label>
              <input className="form-input" {...register('participantName', { required: true })} />
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Email</label>
              <input type="email" className="form-input" {...register('email', { required: true })} />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input type="password" className="form-input" {...register('password', { required: true })} />
            </div>
            <div className="form-group">
              <label className="form-label">Roll No</label>
              <input type="number" min={0} onKeyDown={(e) => {
                // This physically blocks the user from typing '-' or 'e'
                if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                  e.preventDefault();
                }
              }} className="form-input" {...register('rollNo')} />
            </div>
            <div className="form-group">
              <label className="form-label">Class</label>
              <input className="form-input" placeholder="BCA" {...register('studentClass')} />
            </div>
            <div className="form-group">
              <label className="form-label">Division</label>
              <input className="form-input" placeholder="A" {...register('division')} />
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Batch</label>
              <input className="form-input" defaultValue={batch} {...register('batchName')} />
            </div>
          </div>
          <button className="btn btn-primary w-full mt-3" type="submit" disabled={isSubmitting}>
            {isSubmitting ? <><span className="spinner spinner-sm" /> Registering...</> : 'Register Member'}
          </button>
        </form>
      </Modal>

      {/* Change Batch Modal */}
      <Modal open={!!batchModal} onClose={() => setBatchModal(null)} title="Change Batch">
        <form onSubmit={batchForm.handleSubmit(onChangeBatch)}>
          <div className="form-group mb-3">
            <label className="form-label">New Batch Name</label>
            <input className="form-input" placeholder="e.g. 2025" {...batchForm.register('newBatch', { required: true })} />
          </div>
          <button className="btn btn-primary w-full" type="submit">Update Batch</button>
        </form>
      </Modal>

      {/* Batches Modal new*/}
      <Modal
        open={batchesModal}
        onClose={() => setBatchesModal(false)}
        title="Available Batches"
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {(batches || []).map(b => (
            <button
              key={b}
              className="btn btn-ghost"
              onClick={() => {
                setBatch(b)
                setBatchesModal(false)
              }}
            >
              {b}
            </button>
          ))}

          {!batches?.length && (
            <div style={{ color: 'var(--muted)' }}>No batches found</div>
          )}
        </div>
      </Modal>
    </div>
  )
}
