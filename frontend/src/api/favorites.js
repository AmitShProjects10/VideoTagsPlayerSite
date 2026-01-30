const API_URL = '/api/favorites'

function getAuthHeaders() {
  const token = localStorage.getItem('auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  }
}

/**
 * Get all favorite videos for current user
 * @returns {Promise<Array>} Array of favorite videos
 */
export async function getFavorites() {
  const response = await fetch(API_URL, {
    headers: getAuthHeaders()
  })
  if (!response.ok) throw new Error('Failed to get favorites')
  return response.json()
}

/**
 * Add video to favorites
 * @param {string} videoId - Video ID
 * @returns {Promise<object>} Created favorite object
 */
export async function addToFavorites(videoId) {
  const response = await fetch(`${API_URL}/${videoId}`, {
    method: 'POST',
    headers: getAuthHeaders()
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to add to favorites')
  }

  return response.json()
}

/**
 * Remove video from favorites
 * @param {string} videoId - Video ID
 */
export async function removeFromFavorites(videoId) {
  const response = await fetch(`${API_URL}/${videoId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  })

  if (!response.ok) throw new Error('Failed to remove from favorites')
}

/**
 * Check if video is favorited
 * @param {string} videoId - Video ID
 * @returns {Promise<boolean>} True if favorited
 */
export async function checkFavorite(videoId) {
  const response = await fetch(`${API_URL}/check/${videoId}`, {
    headers: getAuthHeaders()
  })

  if (!response.ok) throw new Error('Failed to check favorite status')
  const data = await response.json()
  return data.isFavorite
}
