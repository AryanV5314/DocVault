import { ApiError } from './api'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

function messageFromPayload(payload, status) {
  const detail = payload?.detail
  if (typeof detail === 'string') return detail
  if (detail && typeof detail === 'object' && typeof detail.message === 'string') return detail.message
  if (Array.isArray(detail)) return detail.map((item) => item.msg || item.message).join(', ')
  return `Request failed with status ${status}.`
}

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      headers: { Accept: 'application/json', 'X-Requested-With': 'docvault-web' },
      ...options,
    })
  } catch (error) {
    throw new ApiError('Cannot reach the document service. Check that the containers are running.', 0, error)
  }

  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  if (!response.ok) {
    throw new ApiError(messageFromPayload(payload, response.status), response.status, payload)
  }
  return payload
}

export const documentsApi = {
  categories: () => request('/api/documents/categories'),
  get: (publicId) => request(`/api/documents/${publicId}`),
  list: (query = {}) => {
    const params = new URLSearchParams()
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params.set(key, value)
    })
    const suffix = params.toString()
    return request(`/api/documents${suffix ? `?${suffix}` : ''}`)
  },
  remove: (publicId) => request(`/api/documents/${publicId}`, { method: 'DELETE' }),
  downloadUrl: (publicId) => `${API_BASE}/api/documents/${publicId}/download`,

  /** XHR is used only because fetch cannot report upload progress. */
  upload: (formData, onProgress) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${API_BASE}/api/documents`)
      xhr.withCredentials = true
      xhr.setRequestHeader('Accept', 'application/json')
      xhr.setRequestHeader('X-Requested-With', 'docvault-web')
      xhr.timeout = 120_000

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100))
        }
      }
      xhr.onload = () => {
        let payload = null
        try {
          payload = JSON.parse(xhr.responseText)
        } catch {
          payload = null
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(payload)
        } else {
          reject(new ApiError(messageFromPayload(payload, xhr.status), xhr.status, payload))
        }
      }
      xhr.onerror = () =>
        reject(new ApiError('The upload was interrupted. Check your connection and try again.', 0))
      xhr.ontimeout = () =>
        reject(new ApiError('The upload timed out. Try a smaller file or a faster connection.', 0))
      xhr.onabort = () => reject(new ApiError('Upload cancelled.', 0))

      xhr.send(formData)
    }),
}

export function formatFileSize(bytes) {
  if (!bytes) return '0 KB'
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export const UPLOAD_MAX_BYTES = 25 * 1024 * 1024
export const UPLOAD_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp'
export const UPLOAD_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
