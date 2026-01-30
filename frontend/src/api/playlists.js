const API_URL = '/api/playlists'

function getAuthHeaders() {
  const token = localStorage.getItem('auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  }
}

/**
 * Get all playlists for current user
 * @returns {Promise<Array>} Array of playlist objects with video counts
 */
export async function getPlaylists() {
  const response = await fetch(API_URL, {
    headers: getAuthHeaders()
  })
  if (!response.ok) throw new Error('Failed to get playlists')
  return response.json()
}

/**
 * Get single playlist with videos
 * @param {string} playlistId - Playlist ID
 * @returns {Promise<object>} Playlist object with videos array
 */
export async function getPlaylist(playlistId) {
  const response = await fetch(`${API_URL}/${playlistId}`, {
    headers: getAuthHeaders()
  })
  if (!response.ok) throw new Error('Failed to get playlist')
  return response.json()
}

/**
 * Create a new playlist
 * @param {string} name - Playlist name
 * @param {string} description - Optional description
 * @returns {Promise<object>} Created playlist object
 */
export async function createPlaylist(name, description = '') {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ name, description })
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to create playlist')
  }

  return response.json()
}

/**
 * Update playlist
 * @param {string} playlistId - Playlist ID
 * @param {object} data - { name?, description? }
 * @returns {Promise<object>} Updated playlist object
 */
export async function updatePlaylist(playlistId, data) {
  const response = await fetch(`${API_URL}/${playlistId}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(data)
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to update playlist')
  }

  return response.json()
}

/**
 * Delete a playlist
 * @param {string} playlistId - Playlist ID
 */
export async function deletePlaylist(playlistId) {
  const response = await fetch(`${API_URL}/${playlistId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  })

  if (!response.ok) throw new Error('Failed to delete playlist')
}

/**
 * Add video to playlist
 * @param {string} playlistId - Playlist ID
 * @param {string} videoId - Video ID
 * @returns {Promise<object>} Playlist video object
 */
export async function addVideoToPlaylist(playlistId, videoId) {
  const response = await fetch(`${API_URL}/${playlistId}/videos`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ video_id: videoId })
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to add video to playlist')
  }

  return response.json()
}

/**
 * Remove video from playlist
 * @param {string} playlistId - Playlist ID
 * @param {string} videoId - Video ID
 */
export async function removeVideoFromPlaylist(playlistId, videoId) {
  const response = await fetch(`${API_URL}/${playlistId}/videos/${videoId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  })

  if (!response.ok) throw new Error('Failed to remove video from playlist')
}

/**
 * Reorder video in playlist
 * @param {string} playlistId - Playlist ID
 * @param {string} videoId - Video ID
 * @param {number} position - New position (1-indexed)
 */
export async function reorderVideoInPlaylist(playlistId, videoId, position) {
  const response = await fetch(`${API_URL}/${playlistId}/videos/${videoId}/position`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({ position })
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to reorder video')
  }

  return response.json()
}
