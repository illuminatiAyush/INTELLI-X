import { supabase } from './supabase'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

export async function getApiHeaders(extra = {}) {
  const headers = { ...extra }
  const localToken = localStorage.getItem('ix_api_token')
  if (localToken) {
    headers.Authorization = `Bearer ${localToken}`
    return headers
  }

  try {
    if (supabase) {
      const { data } = await supabase.auth.getSession()
      const token = data?.session?.access_token
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }
    }
  } catch {
    // Fallback cleanly if Supabase session is absent
  }

  const devUserId = localStorage.getItem('ix_dev_user_id')
  if (devUserId && !headers.Authorization) {
    headers['X-Dev-User-Id'] = devUserId
  }
  return headers
}

export async function apiRequest(path, options = {}) {
  const headers = await getApiHeaders(options.headers || {})
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers['Content-Type']
  ) {
    headers['Content-Type'] = 'application/json'
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    let detail = `API error ${response.status}`
    try {
      const errBody = await response.json()
      if (errBody?.detail) detail = errBody.detail
    } catch {
      // Ignore parse failure
    }
    throw new Error(detail)
  }

  if (response.status === 204) return null
  return response.json()
}

export async function apiFetchBlob(path) {
  const headers = await getApiHeaders()
  const response = await fetch(`${API_BASE}${path}`, { headers })
  if (!response.ok) {
    throw new Error(`Download failed (${response.status})`)
  }
  return response.blob()
}
