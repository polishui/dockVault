import axios from 'axios'

const api = axios.create({ baseURL: '' })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('dms_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('dms_token')
      localStorage.removeItem('dms_user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export const authAPI = {
  login: (username, password) =>
    api.post('/auth/login', { username, password }),
}

export const documentsAPI = {
  upload: (file, onProgress) => {
    const form = new FormData()
    form.append('file', file)
    return api.post('/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onProgress,
    })
  },
  list: () => api.get('/documents'),
  get: (id) => api.get(`/documents/${id}`),
  getVersions: (id) => api.get(`/documents/${id}/versions`),
  // inline — for viewer modal (Content-Disposition: inline)
  getViewURL: (id, version) =>
    api.get(`/documents/${id}/versions/${version}/view`),
  // attachment — for Save dialog (Content-Disposition: attachment)
  getDownloadURL: (id, version) =>
    api.get(`/documents/${id}/versions/${version}/dl`),
}
