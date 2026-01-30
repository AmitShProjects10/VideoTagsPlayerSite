const API_URL = '/api/auth'

/**
 * Signup a new user
 * @param {object} data - { username, email, password }
 * @returns {Promise<{token: string, user: object}>}
 */
export async function signup(data) {
  const response = await fetch(`${API_URL}/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Signup failed')
  }

  return response.json()
}

/**
 * Login a user
 * @param {object} data - { username, password }
 * @returns {Promise<{token: string, user: object}>}
 */
export async function login(data) {
  const response = await fetch(`${API_URL}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Login failed')
  }

  return response.json()
}

/**
 * Get current user info
 * @param {string} token - JWT token
 * @returns {Promise<object>} User object
 */
export async function getCurrentUser(token) {
  const response = await fetch(`${API_URL}/me`, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  })

  if (!response.ok) {
    throw new Error('Failed to get user info')
  }

  return response.json()
}
