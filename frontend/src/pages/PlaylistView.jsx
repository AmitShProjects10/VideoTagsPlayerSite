import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getPlaylist, updatePlaylist, deletePlaylist, removeVideoFromPlaylist, addVideoToPlaylist } from '../api/playlists'
import { fetchVideos } from '../api/videos'
import { usePlayer } from '../contexts/PlayerContext'
import Modal from '../components/Modal'

function formatDuration(seconds) {
  if (!seconds) return '--:--'
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export default function PlaylistView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { playPlaylist } = usePlayer()
  const [playlist, setPlaylist] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [showAddVideos, setShowAddVideos] = useState(false)
  const [allVideos, setAllVideos] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [addingVideo, setAddingVideo] = useState(null)
  const [confirmDeletePlaylist, setConfirmDeletePlaylist] = useState(false)
  const [confirmRemoveVideo, setConfirmRemoveVideo] = useState({ isOpen: false, videoId: null, videoTitle: '' })
  const [errorModal, setErrorModal] = useState({ isOpen: false, message: '' })
  const [successModal, setSuccessModal] = useState({ isOpen: false, message: '' })

  useEffect(() => {
    loadPlaylist()
  }, [id])

  useEffect(() => {
    if (showAddVideos) {
      loadAllVideos()
    }
  }, [showAddVideos])

  async function loadPlaylist() {
    try {
      const data = await getPlaylist(id)
      setPlaylist(data)
      setEditName(data.name)
      setEditDescription(data.description || '')
    } catch (err) {
      console.error('Failed to load playlist:', err)
      setErrorModal({ isOpen: true, message: 'Failed to load playlist' })
    } finally {
      setLoading(false)
    }
  }

  async function loadAllVideos() {
    try {
      const data = await fetchVideos()
      // Only show completed videos
      const completed = data.filter(v => v.status === 'completed')
      setAllVideos(completed)
    } catch (err) {
      console.error('Failed to load videos:', err)
      setErrorModal({ isOpen: true, message: 'Failed to load videos' })
    }
  }

  async function handleUpdatePlaylist(e) {
    e.preventDefault()
    try {
      await updatePlaylist(id, {
        name: editName.trim(),
        description: editDescription.trim()
      })
      await loadPlaylist()
      setEditing(false)
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to update playlist' })
    }
  }

  function handleDeleteClick() {
    setConfirmDeletePlaylist(true)
  }

  async function handleDeleteConfirm() {
    try {
      await deletePlaylist(id)
      navigate('/playlists')
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to delete playlist' })
    }
  }

  function handleRemoveClick(videoId, videoTitle) {
    setConfirmRemoveVideo({ isOpen: true, videoId, videoTitle })
  }

  async function handleRemoveConfirm() {
    const { videoId } = confirmRemoveVideo
    if (!videoId) return

    try {
      await removeVideoFromPlaylist(id, videoId)
      await loadPlaylist()
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to remove video' })
    }
  }

  async function handleAddVideo(videoId, videoTitle) {
    setAddingVideo(videoId)
    try {
      await addVideoToPlaylist(id, videoId)
      await loadPlaylist()
      setSuccessModal({ isOpen: true, message: `Added "${videoTitle}" to playlist` })
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to add video' })
    } finally {
      setAddingVideo(null)
    }
  }

  // Filter videos based on search query and exclude already added videos
  const availableVideos = allVideos.filter(video => {
    const alreadyInPlaylist = playlist?.videos?.some(v => v.id === video.id)
    if (alreadyInPlaylist) return false

    if (!searchQuery.trim()) return true

    const query = searchQuery.toLowerCase()
    return video.title?.toLowerCase().includes(query)
  })

  if (loading) {
    return <p className="text-gray-400">Loading playlist...</p>
  }

  if (!playlist) {
    return <p className="text-gray-400">Playlist not found</p>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          {editing ? (
            <form onSubmit={handleUpdatePlaylist} className="space-y-3">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500 text-white text-xl font-bold"
              />
              <textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Description..."
                rows={2}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500 text-white resize-none"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false)
                    setEditName(playlist.name)
                    setEditDescription(playlist.description || '')
                  }}
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <h1 className="text-2xl font-bold">{playlist.name}</h1>
              {playlist.description && (
                <p className="text-gray-400 mt-2">{playlist.description}</p>
              )}
              <p className="text-gray-500 text-sm mt-2">
                {playlist.videos?.length || 0} video{playlist.videos?.length !== 1 ? 's' : ''}
              </p>
            </>
          )}
        </div>
        {!editing && (
          <div className="flex gap-2">
            <button
              onClick={() => setShowAddVideos(!showAddVideos)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                showAddVideos
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : 'bg-gray-700 hover:bg-gray-600'
              }`}
            >
              {showAddVideos ? 'Done Adding' : '+ Add Videos'}
            </button>
            <button
              onClick={() => setEditing(true)}
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm"
            >
              Edit
            </button>
            <button
              onClick={handleDeleteClick}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Add Videos Section */}
      {showAddVideos && (
        <div className="bg-gray-800 rounded-lg p-4 space-y-4">
          <div className="flex items-center gap-3">
            <input
              type="text"
              placeholder="Search videos by name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500 text-white"
            />
            <span className="text-gray-400 text-sm">
              {availableVideos.length} available
            </span>
          </div>

          {availableVideos.length === 0 ? (
            <p className="text-center text-gray-400 py-6">
              {searchQuery ? 'No videos match your search' : 'All videos are already in this playlist'}
            </p>
          ) : (
            <div className="max-h-96 overflow-y-auto space-y-2">
              {availableVideos.map((video) => (
                <div key={video.id} className="bg-gray-700 hover:bg-gray-600 rounded-lg p-3 flex gap-3 items-center transition-colors">
                  <div className="relative w-28 aspect-video bg-gray-900 rounded shrink-0">
                    {video.thumbnail_url ? (
                      <img
                        src={video.thumbnail_url}
                        alt={video.title}
                        className="w-full h-full object-cover rounded"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                        No thumb
                      </div>
                    )}
                    <span className="absolute bottom-0.5 right-0.5 bg-black/80 px-1 py-0.5 rounded text-xs">
                      {formatDuration(video.duration_seconds)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 overflow-hidden">
                    <h3 className="font-medium text-sm truncate">{video.title || 'Untitled'}</h3>
                    {video.resolution && (
                      <p className="text-xs text-gray-400 mt-0.5">{video.resolution}</p>
                    )}
                  </div>
                  <button
                    onClick={() => handleAddVideo(video.id, video.title)}
                    disabled={addingVideo === video.id}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg text-sm font-medium transition-colors shrink-0"
                  >
                    {addingVideo === video.id ? 'Adding...' : 'Add'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!playlist.videos || playlist.videos.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-400 text-lg mb-2">No videos in this playlist</p>
          <p className="text-gray-500 text-sm">
            Add videos from the <Link to="/" className="text-blue-400 hover:text-blue-300">library</Link>
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {playlist.videos.map((video, index) => (
            <div key={video.id} className="bg-gray-800 hover:bg-gray-700 rounded-lg p-3 flex gap-3 items-center transition-colors">
              <div className="text-gray-500 text-xs w-5 shrink-0 text-center">
                {index + 1}
              </div>
              <div
                onClick={() => playPlaylist(playlist.videos, index, playlist.name, id)}
                className="flex-1 flex gap-3 min-w-0 cursor-pointer"
              >
                <div className="relative w-28 aspect-video bg-gray-700 rounded shrink-0 group">
                  {video.thumbnail_url ? (
                    <img
                      src={video.thumbnail_url}
                      alt={video.title}
                      className="w-full h-full object-cover rounded"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                      No thumb
                    </div>
                  )}
                  <span className="absolute bottom-0.5 right-0.5 bg-black/80 px-1 py-0.5 rounded text-xs">
                    {formatDuration(video.duration_seconds)}
                  </span>
                  {/* Play overlay */}
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded">
                    <span className="text-2xl text-white">▶</span>
                  </div>
                </div>
                <div className="flex-1 min-w-0 overflow-hidden flex flex-col justify-center">
                  <h3 className="font-medium text-sm truncate">{video.title || 'Untitled'}</h3>
                  {video.resolution && (
                    <p className="text-xs text-gray-400 mt-0.5">{video.resolution}</p>
                  )}
                </div>
              </div>
              <button
                onClick={() => handleRemoveClick(video.id, video.title)}
                className="text-red-400 hover:text-red-300 shrink-0 w-6 h-6 flex items-center justify-center"
                title="Remove from playlist"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={confirmDeletePlaylist}
        onClose={() => setConfirmDeletePlaylist(false)}
        type="confirm"
        title="Delete Playlist"
        message={`Are you sure you want to delete "${playlist?.name}"?`}
        onConfirm={handleDeleteConfirm}
        confirmText="Yes, Delete"
        cancelText="Cancel"
      />

      <Modal
        isOpen={confirmRemoveVideo.isOpen}
        onClose={() => setConfirmRemoveVideo({ isOpen: false, videoId: null, videoTitle: '' })}
        type="confirm"
        title="Remove Video"
        message={`Remove "${confirmRemoveVideo.videoTitle}" from playlist?`}
        onConfirm={handleRemoveConfirm}
        confirmText="Yes, Remove"
        cancelText="Cancel"
      />

      <Modal
        isOpen={errorModal.isOpen}
        onClose={() => setErrorModal({ isOpen: false, message: '' })}
        type="error"
        title="Error"
        message={errorModal.message}
      />

      <Modal
        isOpen={successModal.isOpen}
        onClose={() => setSuccessModal({ isOpen: false, message: '' })}
        type="success"
        title="Success"
        message={successModal.message}
      />
    </div>
  )
}
