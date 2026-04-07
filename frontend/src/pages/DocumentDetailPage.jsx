import React, { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { documentsAPI } from '../services/api'

const getExt = (name) => name?.split('.').pop()?.toLowerCase() || ''

const getFileIcon = (name) => {
  const icons = { pdf: '📄', doc: '📝', docx: '📝', txt: '📃', md: '📃', xlsx: '📊', xls: '📊', csv: '📊', png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', webp: '🖼️', svg: '🖼️' }
  return icons[getExt(name)] || '📁'
}

const isViewable = (name) => ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'txt', 'md', 'csv'].includes(getExt(name))
const isImage    = (name) => ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(getExt(name))
const isPDF      = (name) => getExt(name) === 'pdf'
const isText     = (name) => ['txt', 'md', 'csv'].includes(getExt(name))

const formatDate = (dateStr) => new Date(dateStr).toLocaleString('en-US', {
  year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
})

// ─── Viewer Modal ─────────────────────────────────────────────────────────────
function ViewerModal({ url, fileName, onClose }) {
  const [textContent, setTextContent] = useState('')
  const [textLoading, setTextLoading] = useState(false)

  useEffect(() => {
    if (isText(fileName) && url) {
      setTextLoading(true)
      fetch(url)
        .then(r => r.text())
        .then(t => setTextContent(t))
        .catch(() => setTextContent('Failed to load file content.'))
        .finally(() => setTextLoading(false))
    }
  }, [url, fileName])

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const handleDownload = () => {
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.target = '_blank'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.88)',
        backdropFilter: 'blur(8px)',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        padding: 24,
        animation: 'fadeIn 0.15s ease',
      }}
    >
      <style>{`@keyframes fadeIn { from { opacity:0; transform:scale(0.98) } to { opacity:1; transform:scale(1) } }`}</style>

      {/* Toolbar */}
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: 10, padding: '10px 16px',
          background: 'var(--surface)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', flexShrink: 0, gap: 12, flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span style={{ fontSize: 20 }}>{getFileIcon(fileName)}</span>
          <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {fileName}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <button className="btn btn-green btn-sm" onClick={handleDownload}>
            ↓ Download
          </button>
          <a href={url} target="_blank" rel="noreferrer"
            className="btn btn-secondary btn-sm"
            onClick={e => e.stopPropagation()}>
            ↗ Open in tab
          </a>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕ Close</button>
        </div>
      </div>

      {/* Viewer area */}
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 1000,
          flex: 1, maxHeight: 'calc(100vh - 150px)',
          background: 'var(--surface)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-lg)', overflow: 'hidden',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >
        {isPDF(fileName) && (
          <iframe
            src={`${url}#toolbar=1&navpanes=1&scrollbar=1`}
            title={fileName}
            style={{ width: '100%', height: '100%', minHeight: '72vh', border: 'none' }}
          />
        )}

        {isImage(fileName) && (
          <div style={{ width: '100%', height: '100%', minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <img
              src={url}
              alt={fileName}
              style={{ maxWidth: '100%', maxHeight: '68vh', objectFit: 'contain', borderRadius: 'var(--radius)' }}
            />
          </div>
        )}

        {isText(fileName) && (
          <div style={{ width: '100%', height: '100%', minHeight: '60vh', overflow: 'auto', padding: 28 }}>
            {textLoading ? (
              <div style={{ textAlign: 'center', padding: 60, color: 'var(--text2)' }}>
                <div className="spinner" style={{ margin: '0 auto 12px', width: 28, height: 28 }} />
                <div>Loading content...</div>
              </div>
            ) : (
              <pre style={{
                fontFamily: 'var(--font-mono)', fontSize: 13, lineHeight: 1.8,
                color: 'var(--text)', whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0,
              }}>
                {textContent}
              </pre>
            )}
          </div>
        )}
      </div>

      <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text3)' }}>
        Press{' '}
        <kbd style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 3, padding: '1px 6px', fontFamily: 'var(--font-mono)' }}>
          Esc
        </kbd>
        {' '}or click outside to close
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function DocumentDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [doc, setDoc] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionLoading, setActionLoading] = useState(null)
  const [viewer, setViewer] = useState(null) // { url, fileName }

  useEffect(() => {
    documentsAPI.get(id)
      .then(res => setDoc(res.data))
      .catch(err => setError(err.response?.data?.error || 'Failed to load document'))
      .finally(() => setLoading(false))
  }, [id])

  const getPresignedURL = async (versionNum, actionPrefix) => {
    const key = `${actionPrefix}-${versionNum}`
    setActionLoading(key)
    try {
      const apiFn = actionPrefix === 'view'
        ? documentsAPI.getViewURL
        : documentsAPI.getDownloadURL
      const res = await apiFn(id, versionNum)
      return res.data.url
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to fetch file URL')
      return null
    } finally {
      setActionLoading(null)
    }
  }

  // View — opens modal with presigned URL
  const handleView = async (versionNum, fileName) => {
    const url = await getPresignedURL(versionNum, 'view')
    if (url) setViewer({ url, fileName })
  }

  // Download — fetches presigned URL then triggers browser save dialog
  const handleDownload = async (versionNum, fileName) => {
    const url = await getPresignedURL(versionNum, 'dl')
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.target = '_blank'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const closeViewer = useCallback(() => setViewer(null), [])

  if (loading) return (
    <div className="loading-center">
      <div className="spinner" style={{ width: 32, height: 32 }} />
      <span>Loading document...</span>
    </div>
  )

  if (error) return (
    <div>
      <div className="alert alert-error">{error}</div>
      <button className="btn btn-secondary" onClick={() => navigate('/documents')}>← Back</button>
    </div>
  )

  const versions = doc?.versions || []
  const latest = versions[versions.length - 1]

  return (
    <div>
      {viewer && <ViewerModal url={viewer.url} fileName={viewer.fileName} onClose={closeViewer} />}

      {/* Back */}
      <button className="btn btn-ghost btn-sm" onClick={() => navigate('/documents')} style={{ marginBottom: 24 }}>
        ← Back to Documents
      </button>

      {/* Document header card */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 48 }}>{getFileIcon(doc.name)}</div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: -0.5, marginBottom: 8 }}>{doc.name}</h1>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, color: 'var(--text2)', fontFamily: 'var(--font-mono)' }}>ID: {doc.id}</span>
              <span style={{ fontSize: 13, color: 'var(--text2)' }}>Created {formatDate(doc.created_at)}</span>
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ fontSize: 36, fontWeight: 800, color: 'var(--accent)', lineHeight: 1 }}>{versions.length}</div>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>version{versions.length !== 1 ? 's' : ''}</div>
          </div>
        </div>
      </div>

      {/* Latest version banner */}
      {latest && (
        <div style={{
          background: 'linear-gradient(135deg, var(--accent-dim) 0%, transparent 100%)',
          border: '1px solid rgba(108,99,255,0.3)', borderRadius: 'var(--radius-lg)',
          padding: '20px 24px', marginBottom: 24,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap',
        }}>
          <div>
            <div style={{ fontSize: 12, color: 'var(--accent2)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 }}>
              Latest Version
            </div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>Version {latest.version_number}</div>
            <div style={{ fontSize: 13, color: 'var(--text2)', marginTop: 2 }}>Uploaded {formatDate(latest.uploaded_at)}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {isViewable(doc.name) && (
              <button className="btn btn-primary"
                onClick={() => handleView(latest.version_number, doc.name)}
                disabled={!!actionLoading}>
                {actionLoading === `view-${latest.version_number}`
                  ? <><span className="spinner" style={{ width: 14, height: 14 }} /> Loading...</>
                  : '👁  View'}
              </button>
            )}
            <button className="btn btn-secondary"
              onClick={() => handleDownload(latest.version_number, doc.name)}
              disabled={!!actionLoading}>
              {actionLoading === `dl-${latest.version_number}`
                ? <><span className="spinner" style={{ width: 14, height: 14 }} /> Fetching...</>
                : '↓  Download'}
            </button>
          </div>
        </div>
      )}

      {/* Non-viewable notice */}
      {latest && !isViewable(doc.name) && (
        <div className="alert alert-info" style={{ marginBottom: 24 }}>
          💡 <strong>.{getExt(doc.name)}</strong> files cannot be previewed inline — use Download instead.
          Supported previews: PDF, images (PNG/JPG/GIF/WebP/SVG), text files (TXT/MD/CSV).
        </div>
      )}

      {/* Version history timeline */}
      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Version History</h2>

      {versions.length === 0 ? (
        <div className="empty-state"><div className="empty-state-title">No versions found</div></div>
      ) : (
        <div style={{ position: 'relative' }}>
          {/* Timeline rail */}
          <div style={{ position: 'absolute', left: 20, top: 0, bottom: 0, width: 2, background: 'var(--border)' }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[...versions].reverse().map((v, idx) => {
              const isLatest     = idx === 0
              const isLoadingView = actionLoading === `view-${v.version_number}`
              const isLoadingDl   = actionLoading === `dl-${v.version_number}`

              return (
                <div key={v.id} style={{ display: 'flex', gap: 20, paddingLeft: 52, position: 'relative' }}>
                  {/* Dot */}
                  <div style={{
                    position: 'absolute', left: 12, top: 20,
                    width: 18, height: 18, borderRadius: '50%', zIndex: 1,
                    background: isLatest ? 'var(--accent)' : 'var(--surface2)',
                    border: `2px solid ${isLatest ? 'var(--accent)' : 'var(--border2)'}`,
                    boxShadow: isLatest ? '0 0 14px rgba(108,99,255,0.55)' : 'none',
                  }} />

                  <div className="card" style={{
                    flex: 1, display: 'flex', alignItems: 'center', gap: 16,
                    padding: '16px 20px', flexWrap: 'wrap',
                    borderColor: isLatest ? 'rgba(108,99,255,0.4)' : 'var(--border)',
                  }}>
                    {/* Meta */}
                    <div style={{ flex: 1, minWidth: 160 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5, flexWrap: 'wrap' }}>
                        <span className="badge badge-version">v{v.version_number}</span>
                        {isLatest && (
                          <span style={{
                            fontSize: 11, background: 'var(--green-dim)', color: 'var(--green)',
                            border: '1px solid rgba(61,220,151,0.3)', borderRadius: 4,
                            padding: '1px 7px', fontWeight: 600,
                          }}>LATEST</span>
                        )}
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text2)' }}>{formatDate(v.uploaded_at)}</div>
                      <div style={{
                        fontSize: 11, color: 'var(--text3)', fontFamily: 'var(--font-mono)',
                        marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 380,
                      }}>
                        {v.s3_key}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                      {isViewable(doc.name) && (
                        <button className="btn btn-ghost btn-sm"
                          onClick={() => handleView(v.version_number, doc.name)}
                          disabled={!!actionLoading}
                          title="Preview this version">
                          {isLoadingView
                            ? <span className="spinner" style={{ width: 13, height: 13 }} />
                            : '👁  View'}
                        </button>
                      )}
                      <button className="btn btn-ghost btn-sm"
                        onClick={() => handleDownload(v.version_number, doc.name)}
                        disabled={!!actionLoading}
                        title="Download this version">
                        {isLoadingDl
                          ? <span className="spinner" style={{ width: 13, height: 13 }} />
                          : '↓  Download'}
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Upload new version CTA */}
      <div style={{
        marginTop: 32, textAlign: 'center', padding: 24,
        background: 'var(--surface)', borderRadius: 'var(--radius-lg)',
        border: '1px dashed var(--border2)',
      }}>
        <p style={{ color: 'var(--text2)', marginBottom: 12, fontSize: 14 }}>
          Want to upload a new version of this document?
        </p>
        <button className="btn btn-secondary" onClick={() => navigate('/upload')}>
          Upload New Version
        </button>
      </div>
    </div>
  )
}
