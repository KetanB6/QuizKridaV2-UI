import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import Sidebar from '../components/Sidebar'
import Modal from '../components/Modal'
import { apiImageList, apiDeleteImage, apiDeleteAllImages, getErrorMessage } from '../api/client'

export const FILE_BASE = import.meta.env.VITE_FILE_BASE || `http://${window.location.hostname}:8080`

function resolveImage(path) {
  if (!path) return null
  if(path.startsWith('http')) return path

  const clean = path.replace(/^\/+/, '')
  return `${FILE_BASE}/${clean}`
}

function fileName(path) {
  // "uploads/uuid_name.jpg" → "name.jpg"
  const base = path.split('/').pop() || path
  const uuidPrefix = /^[0-9a-f-]{36}_/i
  return base.replace(uuidPrefix, '')
}

export default function ManageGallery() {
  const qc = useQueryClient()
  const [deleteAllModal, setDeleteAllModal] = useState(false)
  const [deletingPath,   setDeletingPath]   = useState(null)   // path being deleted
  const [deleting,       setDeleting]       = useState(false)
  const [search,         setSearch]         = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['image-gallery'],
    queryFn:  () => apiImageList().then(r => r.data),
  })

  const images = (data || []).filter(p =>
    !search || fileName(p).toLowerCase().includes(search.toLowerCase())
  )

  const IMAGE_DELETION_RESTRICTED = true;

  // ── Delete single image ──────────────────────────────────────────────────
  const handleDelete = async (path) => {
    if (IMAGE_DELETION_RESTRICTED) {
      toast.error('Image deletion is prohibited as the backend is deployed on a free tier plan.');
      return;
    }
    setDeletingPath(path)
    try {
      await apiDeleteImage(encodeURIComponent(path))
      toast.success('Image deleted')
      qc.invalidateQueries({ queryKey: ['image-gallery'] })
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeletingPath(null)
    }
  }

  // ── Delete all images ────────────────────────────────────────────────────
  const handleDeleteAll = async () => {
  if (IMAGE_DELETION_RESTRICTED) {
    toast.error('These images are for demo purposes only and cannot be deleted as the backend is deployed on a free tier plan.');
    return;
  }

  setDeleting(true);
  try {
    await apiDeleteAllImages();
    toast.success('All images deleted');
    qc.invalidateQueries({ queryKey: ['image-gallery'] });
    setDeleteAllModal(false);
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    setDeleting(false);
  }
};

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">

        {/* ── Page header ── */}
        <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 className="page-title">🖼️ Image Gallery</h1>
            <p className="page-subtitle">
              All uploaded images &nbsp;·&nbsp;
              <strong>{data?.length ?? '…'}</strong> file{data?.length !== 1 ? 's' : ''}
            </p>
          </div>
          <button
            className="btn btn-danger"
            onClick={() => setDeleteAllModal(true)}
            disabled={!data?.length}
          >
            🗑 Delete All Images
          </button>
        </div>

        {/* ── Search ── */}
        <div className="form-group mb-3" style={{ maxWidth: 320 }}>
          <input
            className="form-input"
            placeholder="Search by filename…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* ── Grid ── */}
        {isLoading ? (
          <div className="loading-screen" style={{ height: 'auto', padding: '3rem' }}>
            <span className="spinner" />
            <span className="text-muted">Loading images…</span>
          </div>
        ) : images.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🖼️</div>
            <p>{search ? 'No images match your search.' : 'No images uploaded yet.'}</p>
          </div>
        ) : (
          <div className="gallery-grid">
            {images.map(path => {
              const isBeingDeleted = deletingPath === path
              return (
                <div key={path} className={`gallery-item ${isBeingDeleted ? 'gallery-item-deleting' : ''}`}>
                  {/* Delete button */}
                  <button
                    className="gallery-delete-btn"
                    onClick={() => handleDelete(path)}
                    disabled={isBeingDeleted}
                    title="Delete image"
                  >
                    {isBeingDeleted ? <span className="spinner spinner-sm" /> : '✕'}
                  </button>

                  {/* Image */}
                  <div className="gallery-img-wrap">
                    <img
                      src={resolveImage(path)}
                      alt={fileName(path)}
                      className="gallery-img"
                      loading="lazy"
                    />
                  </div>

                  {/* Filename */}
                  <div className="gallery-caption" title={fileName(path)}>
                    {fileName(path)}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* ── Delete All confirmation modal ── */}
        <Modal open={deleteAllModal} onClose={() => setDeleteAllModal(false)} title="Delete All Images">
          <div className="alert alert-danger mb-3">
            <span>⚠️</span>
            <span>This will permanently delete <strong>all {data?.length} images</strong> from the server.
            Any questions or options referencing these images will have broken image links.</span>
          </div>
          <p className="text-muted mb-4" style={{ fontSize: '0.9rem' }}>This action cannot be undone.</p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost" onClick={() => setDeleteAllModal(false)} disabled={deleting}>
              Cancel
            </button>
            <button className="btn btn-danger" onClick={handleDeleteAll} disabled={deleting}>
              {deleting ? <><span className="spinner spinner-sm" /> Deleting…</> : '🗑 Yes, Delete All'}
            </button>
          </div>
        </Modal>

      </main>
    </div>
  )
}
