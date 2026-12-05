const API_BASE =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

const TOKEN_KEY = 'npulse-auth-token'

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

export async function apiRequest(path, options = {}) {
  const token = getAuthToken()
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`)
  }

  return data
}

export async function checkBackendHealth() {
  try {
    return await apiRequest('/health')
  } catch {
    return { ok: false }
  }
}

export function loginAccount(email, password) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function registerBusinessAccount(payload) {
  return apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchCurrentAccount() {
  return apiRequest('/auth/me')
}

export function loginFounderWithGoogle(payload) {
  return apiRequest('/auth/founder-google', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function requestPasswordReset(email) {
  return apiRequest('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function confirmPasswordReset(payload) {
  return apiRequest('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function requestFounderOtp(email) {
  return apiRequest('/auth/founder-otp/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function verifyFounderOtp(payload) {
  return apiRequest('/auth/founder-otp/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
