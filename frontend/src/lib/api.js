const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, status, payload) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

function buildUrl(path, query) {
  let url = `${API_BASE}${path}`
  if (query) {
    const params = new URLSearchParams()
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params.set(key, value)
    })
    const suffix = params.toString()
    if (suffix) url += `?${suffix}`
  }
  return url
}

async function errorFromResponse(response) {
  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  const detail = payload?.detail
  const message =
    typeof detail === 'string'
      ? detail
      : Array.isArray(detail)
        ? detail.map((item) => item.msg || item.message).join(', ')
        : `Request failed with status ${response.status}.`
  return new ApiError(message, response.status, payload)
}

async function requestBlob(path, { adminKey, query } = {}) {
  const headers = { Accept: 'text/csv' }
  if (adminKey) headers['X-Admin-Key'] = adminKey

  let response
  try {
    response = await fetch(buildUrl(path, query), { headers })
  } catch (error) {
    throw new ApiError(
      'Cannot reach the content API. Check that the containers are running.',
      0,
      error,
    )
  }

  if (!response.ok) throw await errorFromResponse(response)

  const disposition = response.headers.get('Content-Disposition') || ''
  const match = disposition.match(/filename="?([^";]+)"?/i)
  return { blob: await response.blob(), filename: match ? match[1] : null }
}

async function request(path, { method = 'GET', body, adminKey, query } = {}) {
  const headers = { Accept: 'application/json' }
  if (adminKey) headers['X-Admin-Key'] = adminKey
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const url = buildUrl(path, query)

  let response
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    throw new ApiError(
      'Cannot reach the content API. Check that the containers are running.',
      0,
      error,
    )
  }

  if (!response.ok) throw await errorFromResponse(response)

  if (response.status === 204) return null
  return response.json()
}

export const contentApi = {
  getLanding: (locale = 'en') =>
    request('/api/content/landing', { query: { locale } }),
  getPage: (slug, locale = 'en') =>
    request(`/api/content/pages/${encodeURIComponent(slug)}`, { query: { locale } }),
  getPages: () => request('/api/content/pages'),
  getNavigation: () => request('/api/content/navigation'),
  getFeatures: () => request('/api/content/features'),
  getFaqs: () => request('/api/content/faqs'),
  getPlans: () => request('/api/content/plans'),
  getCategories: () => request('/api/content/categories'),
}

export const adminApi = {
  getOverview: (key) => request('/api/admin/content/overview', { adminKey: key }),
  getPlatformOverview: (key) =>
    request('/api/admin/content/platform-overview', { adminKey: key }),

  getPages: (key) => request('/api/admin/content/pages', { adminKey: key }),
  getPage: (key, slug) =>
    request(`/api/admin/content/pages/${encodeURIComponent(slug)}`, { adminKey: key }),
  updatePage: (key, slug, data) =>
    request(`/api/admin/content/pages/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      adminKey: key,
      body: data,
    }),
  saveBlock: (key, slug, sectionKey, data) =>
    request(
      `/api/admin/content/pages/${encodeURIComponent(slug)}/blocks/${encodeURIComponent(sectionKey)}`,
      { method: 'PUT', adminKey: key, body: data },
    ),
  deleteBlock: (key, slug, sectionKey, locale = 'en') =>
    request(
      `/api/admin/content/pages/${encodeURIComponent(slug)}/blocks/${encodeURIComponent(sectionKey)}`,
      { method: 'DELETE', adminKey: key, query: { locale } },
    ),

  getFeatures: (key) => request('/api/admin/content/features', { adminKey: key }),
  createFeature: (key, data) =>
    request('/api/admin/content/features', { method: 'POST', adminKey: key, body: data }),
  updateFeature: (key, id, data) =>
    request(`/api/admin/content/features/${id}`, { method: 'PUT', adminKey: key, body: data }),
  deleteFeature: (key, id) =>
    request(`/api/admin/content/features/${id}`, { method: 'DELETE', adminKey: key }),

  getFaqs: (key) => request('/api/admin/content/faqs', { adminKey: key }),
  createFaq: (key, data) =>
    request('/api/admin/content/faqs', { method: 'POST', adminKey: key, body: data }),
  updateFaq: (key, id, data) =>
    request(`/api/admin/content/faqs/${id}`, { method: 'PUT', adminKey: key, body: data }),
  deleteFaq: (key, id) =>
    request(`/api/admin/content/faqs/${id}`, { method: 'DELETE', adminKey: key }),

  getPlans: (key) => request('/api/admin/content/plans', { adminKey: key }),
  createPlan: (key, data) =>
    request('/api/admin/content/plans', { method: 'POST', adminKey: key, body: data }),
  updatePlan: (key, id, data) =>
    request(`/api/admin/content/plans/${id}`, { method: 'PUT', adminKey: key, body: data }),
  deletePlan: (key, id) =>
    request(`/api/admin/content/plans/${id}`, { method: 'DELETE', adminKey: key }),

  getUsers: (key, filters = {}) =>
    request('/api/admin/users', { adminKey: key, query: filters }),
  inviteUser: (key, data) =>
    request('/api/admin/users/invite', { method: 'POST', adminKey: key, body: data }),
  exportUsers: (key, filters = {}) =>
    requestBlob('/api/admin/users/export', { adminKey: key, query: filters }),
  deleteUser: (key, id) =>
    request(`/api/admin/users/${id}`, { method: 'DELETE', adminKey: key }),

  getAccess: (key) => request('/api/admin/access', { adminKey: key }),
  assignAdmin: (key, data) =>
    request('/api/admin/access', { method: 'POST', adminKey: key, body: data }),
  updateAdminRole: (key, id, roleId) =>
    request(`/api/admin/access/${id}`, {
      method: 'PATCH',
      adminKey: key,
      body: { role_id: roleId },
    }),
  removeAdmin: (key, id) =>
    request(`/api/admin/access/${id}`, { method: 'DELETE', adminKey: key }),
  exportAdmins: (key) =>
    requestBlob('/api/admin/access/export', { adminKey: key }),

  getNavigation: (key) => request('/api/admin/content/navigation', { adminKey: key }),
  createNavigation: (key, data) =>
    request('/api/admin/content/navigation', { method: 'POST', adminKey: key, body: data }),
  updateNavigation: (key, id, data) =>
    request(`/api/admin/content/navigation/${id}`, { method: 'PUT', adminKey: key, body: data }),
  deleteNavigation: (key, id) =>
    request(`/api/admin/content/navigation/${id}`, { method: 'DELETE', adminKey: key }),
}
