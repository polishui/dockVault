import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { documentsAPI } from '../services/api'

const getFileIcon = (name) => {
  const ext = name?.split('.').pop()?.toLowerCase()
  const icons = { pdf: '📄', doc: '📝', docx: '📝', txt: '📃', xlsx: '📊', xls: '📊', png: '🖼️', jpg: '🖼️', jpeg: '🖼️' }
  return icons[ext] || '📁'
}

const formatDate = (dateStr) => {
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    documentsAPI.list()
      .then(res => setDocuments(res.data || []))
      .catch(err => setError(err.response?.data?.error || 'Failed to load documents'))
      .finally(() => setLoading(false))
  }, [])

  const filtered = documents.filter(d => d.name.toLowerCase().includes(search.toLowerCase()))

  if (loading) return (
    <div className="loading-center">
      <div className="spinner" style={{ width: 32, height: 32 }} />
      <span>Loading documents...</span>
    </div>
  )

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 className="page-title">Documents</h1>
          <p className="page-subtitle">{documents.length} document{documents.length !== 1 ? 's' : ''} stored</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/upload')}>+ Upload New</button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {documents.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <input className="form-input" type="text" placeholder="Search documents..."
            value={search} onChange={e => setSearch(e.target.value)} style={{ maxWidth: 360 }} />
        </div>
      )}

      {documents.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📂</div>
          <div className="empty-state-title">No documents yet</div>
          <div className="empty-state-desc">Upload your first document to get started</div>
          <button className="btn btn-primary" onClick={() => navigate('/upload')}>Upload Document</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🔍</div>
          <div className="empty-state-title">No results</div>
          <div className="empty-state-desc">No documents match "{search}"</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {filtered.map(doc => (
            <div key={doc.id} className="card"
              onClick={() => navigate(`/documents/${doc.id}`)}
              style={{ display: 'flex', alignItems: 'center', gap: 16, cursor: 'pointer', transition: 'all 0.15s' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.background = 'var(--surface2)' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--surface)' }}
            >
              <div style={{ fontSize: 32, flexShrink: 0 }}>{getFileIcon(doc.name)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {doc.name}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text2)', fontFamily: 'var(--font-mono)' }}>
                  Created {formatDate(doc.created_at)}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                <span className="badge badge-count">ID: {doc.id.slice(0, 8)}…</span>
                <span style={{ color: 'var(--text3)', fontSize: 18 }}>›</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
