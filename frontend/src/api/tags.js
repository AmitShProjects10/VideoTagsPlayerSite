const API_URL = '/api/tags'

function getAuthHeaders() {
  const token = localStorage.getItem('auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  }
}

/**
 * Get all unique tags for current user
 * @returns {Promise<string[]>} Array of tag names
 */
export async function getTags() {
  const response = await fetch(API_URL, {
    headers: getAuthHeaders()
  })
  if (!response.ok) throw new Error('Failed to get tags')
  return response.json()
}

/**
 * Get tags for a specific video
 * @param {string} videoId - Video ID
 * @returns {Promise<Array>} Array of tag objects
 */
export async function getVideoTags(videoId) {
  const response = await fetch(`${API_URL}/video/${videoId}`, {
    headers: getAuthHeaders()
  })
  if (!response.ok) throw new Error('Failed to get video tags')
  return response.json()
}

/**
 * Add a tag to a video
 * @param {string} videoId - Video ID
 * @param {string} tagName - Tag name
 * @returns {Promise<object>} Created tag object
 */
export async function addTagToVideo(videoId, tagName) {
  const response = await fetch(`${API_URL}/video/${videoId}`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ tag_name: tagName })
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to add tag')
  }

  return response.json()
}

/**
 * Remove a tag
 * @param {string} tagId - Tag ID
 */
export async function removeTag(tagId) {
  const response = await fetch(`${API_URL}/${tagId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  })

  if (!response.ok) throw new Error('Failed to remove tag')
}

/**
 * Get all videos grouped by tags
 * @returns {Promise<object>} Object with tags as keys and video arrays as values
 */
export async function getTaggedVideos() {
  const response = await fetch(`${API_URL}/videos`, {
    headers: getAuthHeaders()
  })
  if (!response.ok) throw new Error('Failed to get tagged videos')
  return response.json()
}

/**
 * Create a standalone tag in library
 * @param {string} tagName - Tag name
 * @returns {Promise<object>} Created tag object
 */
export async function createTag(tagName) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ tag_name: tagName })
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to create tag')
  }

  return response.json()
}

/**
 * Delete a standalone tag from library
 * @param {string} tagName - Tag name
 */
export async function deleteLibraryTag(tagName) {
  const response = await fetch(`${API_URL}/library/${encodeURIComponent(tagName)}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  })

  if (!response.ok) throw new Error('Failed to delete tag')
}
