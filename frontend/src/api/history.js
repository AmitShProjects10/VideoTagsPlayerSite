const API_URL = '/api/history'

function getAuthHeaders() {
  const token = localStorage.getItem('auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  }
}

/**
 * Get watch history for current user
 * @returns {Promise<Array>} Array of watched videos
 */
export async function getWatchHistory() {
  const response = await fetch(API_URL, {
    headers: getAuthHeaders()
  })
  if (!response.ok) throw new Error('Failed to get watch history')
  return response.json()
}

/**
 * Record video watch
 * @param {string} videoId - Video ID
 * @returns {Promise<object>} Created history entry
 */
export async function recordWatch(videoId) {
  const response = await fetch(`${API_URL}/${videoId}`, {
    method: 'POST',
    headers: getAuthHeaders()
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to record watch')
  }

  return response.json()
}

/**
 * Clear all watch history
 */
export async function clearWatchHistory() {
  const response = await fetch(API_URL, {
    method: 'DELETE',
    headers: getAuthHeaders()
  })

  if (!response.ok) throw new Error('Failed to clear watch history')
}
