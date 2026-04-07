import React, { useState, useRef, useCallback } from 'react'
import { documentsAPI } from '../services/api'

const getFileIcon = (name) => {
  const ext = name?.split('.').pop()?.toLowerCase()
  const icons = { pdf: '📄', doc: '📝', docx: '📝', txt: '📃', xlsx: '📊', xls: '📊', png: '🖼️', jpg: '🖼️', jpeg: '🖼️' }
  return icons[ext] || '📁'
}

const formatSize = (bytes) => {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

export default function UploadPage() {
  const [file, setFile] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const fileInputRef = useRef()

  const onDrop = useCallback((e) => {
    e.preventDefault()
    setDragging(false)
    const dropped = e.dataTransfer.files[0]
    if (dropped) setFile(dropped)
  }, [])

  const handleUpload = async () => {
    if (!file) return
    setUploading(true); setError(''); setResult(null); setProgress(0)
    try {
      const res = await documentsAPI.upload(file, (e) => {
        if (e.total) setProgress(Math.round((e.loaded / e.total) * 100))
      })
      setResult(res.data)
      setFile(null)
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed')
    } finally {
      setUploading(false); setProgress(0)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Upload Document</h1>
        <p className="page-subtitle">Upload a new document or a new version of an existing one</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {result && (
        <div className="alert alert-success">
          ✓ Uploaded successfully as <strong>version v{result.version_number}</strong>
        </div>
      )}

      <div
        onClick={() => fileInputRef.current.click()}
        onDrop={onDrop}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        style={{
          border: `2px dashed ${dragging ? 'var(--accent)' : file ? 'var(--green)' : 'var(--border2)'}`,
          borderRadius: 'var(--radius-lg)', padding: '60px 40px', textAlign: 'center', cursor: 'pointer',
          background: dragging ? 'var(--accent-dim)' : file ? 'var(--green-dim)' : 'var(--surface)',
          transition: 'all 0.2s', marginBottom: 24,
        }}
      >
        <input ref={fileInputRef} type="file" style={{ display: 'none' }} onChange={e => setFile(e.target.files[0])} />
        {file ? (
          <div>
            <div style={{ fontSize: 48, marginBottom: 12 }}>{getFileIcon(file.name)}</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--green)', marginBottom: 4 }}>{file.name}</div>
            <div style={{ fontSize: 14, color: 'var(--text2)' }}>{formatSize(file.size)}</div>
            <div style={{ fontSize: 13, color: 'var(--text3)', marginTop: 8 }}>Click or drop to change file</div>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: 48, marginBottom: 16 }}>☁️</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>Drop your file here</div>
            <div style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 4 }}>or click to browse</div>
            <div style={{ fontSize: 12, color: 'var(--text3)' }}>PDF, DOCX, TXT, XLSX, PNG, JPG and more</div>
          </div>
        )}
      </div>

      <div className="alert alert-info" style={{ marginBottom: 24 }}>
        💡 If you upload a file with the same name as an existing document, it will automatically be saved as a new version.
      </div>

      {uploading && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text2)', marginBottom: 8 }}>
            <span>Uploading...</span><span>{progress}%</span>
          </div>
          <div style={{ height: 6, background: 'var(--surface2)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${progress}%`, background: 'linear-gradient(90deg, var(--accent), var(--accent2))', borderRadius: 3, transition: 'width 0.2s' }} />
          </div>
        </div>
      )}

      <button className="btn btn-primary" onClick={handleUpload} disabled={!file || uploading} style={{ minWidth: 160, justifyContent: 'center' }}>
        {uploading ? <><span className="spinner" style={{ width: 16, height: 16 }} /> Uploading...</> : '↑  Upload Document'}
      </button>
    </div>
  )
}
