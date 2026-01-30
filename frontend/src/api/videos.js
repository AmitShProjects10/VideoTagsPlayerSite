const API_BASE = '/api'

function getAuthHeaders() {
  const token = localStorage.getItem('auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  }
}

export async function fetchVideos() {
  const res = await fetch(`${API_BASE}/videos`, {
    headers: getAuthHeaders()
  })
  if (!res.ok) throw new Error('Failed to fetch videos')
  return res.json()
}

export async function fetchVideo(id) {
  const res = await fetch(`${API_BASE}/videos/${id}`, {
    headers: getAuthHeaders()
  })
  if (!res.ok) throw new Error('Failed to fetch video')
  return res.json()
}

export async function fetchVideoInfo(url) {
  const res = await fetch(`${API_BASE}/videos/info`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ url })
  })
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to fetch video info')
  }
  return res.json()
}

export async function searchYouTube(query) {
  const res = await fetch(`${API_BASE}/videos/search`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ query })
  })
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to search YouTube')
  }
  return res.json()
}

export async function submitVideo(url, formatType, videoItag, audioItag, videoInfo = null) {
  const res = await fetch(`${API_BASE}/videos`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      url,
      formatType,
      videoItag,
      audioItag,
      title: videoInfo?.title,
      thumbnail_url: videoInfo?.thumbnail_url,
      duration_seconds: videoInfo?.duration
    })
  })
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to submit video')
  }
  return res.json()
}

export async function deleteVideo(id) {
  const res = await fetch(`${API_BASE}/videos/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  })
  if (!res.ok) throw new Error('Failed to delete video')
}

export async function bulkUploadVideos(urls) {
  const res = await fetch(`${API_BASE}/videos/bulk`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ urls })
  })
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to bulk upload videos')
  }
  return res.json()
}

export async function cancelDownload(id) {
  const res = await fetch(`${API_BASE}/videos/${id}/cancel`, {
    method: 'POST',
    headers: getAuthHeaders()
  })
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to cancel download')
  }
  return res.json()
}
