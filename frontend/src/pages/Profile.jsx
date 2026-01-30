import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { getTags, createTag, deleteLibraryTag } from '../api/tags'
import { getPlaylists, createPlaylist, deletePlaylist } from '../api/playlists'
import { getWatchHistory, clearWatchHistory } from '../api/history'
import TagCreator from '../components/TagCreator'
import PlaylistCreator from '../components/PlaylistCreator'
import { getTagColor } from '../utils/tagColors'
import Modal from '../components/Modal'

function formatDuration(seconds) {
  if (!seconds) return '--:--'
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function formatDate(dateString) {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now - date
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString()
}

export default function Profile() {
  const { user } = useAuth()
  const [tags, setTags] = useState([])
  const [playlists, setPlaylists] = useState([])
  const [history, setHistory] = useState([])
  const [showTagCreator, setShowTagCreator] = useState(false)
  const [showPlaylistCreator, setShowPlaylistCreator] = useState(false)
  const [loading, setLoading] = useState(true)
  const [confirmClearHistory, setConfirmClearHistory] = useState(false)
  const [confirmDeleteTag, setConfirmDeleteTag] = useState({ isOpen: false, tagId: null, tagName: '' })
  const [confirmDeletePlaylist, setConfirmDeletePlaylist] = useState({ isOpen: false, playlistId: null, playlistName: '' })
  const [errorModal, setErrorModal] = useState({ isOpen: false, message: '' })

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    try {
      await Promise.all([
        loadTags(),
        loadPlaylists(),
        loadHistory()
      ])
    } finally {
      setLoading(false)
    }
  }

  async function loadTags() {
    try {
      const data = await getTags()
      setTags(data)
    } catch (err) {
      console.error('Failed to load tags:', err)
    }
  }

  async function loadPlaylists() {
    try {
      const data = await getPlaylists()
      setPlaylists(data)
    } catch (err) {
      console.error('Failed to load playlists:', err)
    }
  }

  async function loadHistory() {
    try {
      const data = await getWatchHistory()
      setHistory(data.slice(0, 20)) // Show last 20 watched
    } catch (err) {
      console.error('Failed to load history:', err)
    }
  }

  function handleClearHistoryClick() {
    setConfirmClearHistory(true)
  }

  async function handleClearHistoryConfirm() {
    try {
      await clearWatchHistory()
      await loadHistory()
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to clear history' })
    }
  }

  function handleDeleteTagClick(tagId, tagName) {
    setConfirmDeleteTag({ isOpen: true, tagId, tagName })
  }

  async function handleDeleteTagConfirm() {
    const { tagName } = confirmDeleteTag
    if (!tagName) return

    try {
      await deleteLibraryTag(tagName)
      await loadTags()
      // Notify other components that tags were updated
      window.dispatchEvent(new Event('tagsUpdated'))
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to delete tag' })
    }
  }

  function handleDeletePlaylistClick(playlistId, playlistName) {
    setConfirmDeletePlaylist({ isOpen: true, playlistId, playlistName })
  }

  async function handleDeletePlaylistConfirm() {
    const { playlistId } = confirmDeletePlaylist
    if (!playlistId) return

    try {
      await deletePlaylist(playlistId)
      await loadPlaylists()
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to delete playlist' })
    }
  }

  function handleTagCreated() {
    loadTags()
    setShowTagCreator(false)
    // Notify other components that tags were updated
    window.dispatchEvent(new Event('tagsUpdated'))
  }

  function handlePlaylistCreated() {
    loadPlaylists()
    setShowPlaylistCreator(false)
  }

  if (loading) {
    return <p className="text-gray-400">Loading profile...</p>
  }

  return (
    <div className="space-y-6">
      {/* Profile Header */}
      <section className="bg-gray-800 rounded-lg p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">{user?.username}</h1>
            {user?.email && (
              <p className="text-gray-400 text-sm mt-1">{user.email}</p>
            )}
          </div>
          <div className="flex gap-6 text-center">
            <div>
              <div className="text-2xl font-bold text-blue-400">0</div>
              <div className="text-xs text-gray-400">Followers</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-purple-400">0</div>
              <div className="text-xs text-gray-400">Following</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-orange-400">{playlists.length}</div>
              <div className="text-xs text-gray-400">Playlists</div>
            </div>
          </div>
        </div>
      </section>

      {/* Recently Watched - Main Panel */}
      <section className="bg-gray-800 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">Recently Watched</h2>
          {history.length > 0 && (
            <button
              onClick={handleClearHistoryClick}
              className="px-3 py-1.5 bg-red-600 hover:bg-red-700 rounded text-xs font-medium"
            >
              Clear History
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-gray-400 text-center py-12">
            No watch history yet. Videos you watch will appear here.
          </p>
        ) : (
          <div className="relative">
            <div className="flex gap-4 overflow-x-auto pb-2">
              {history.map((video) => (
                <Link
                  key={`${video.id}-${video.watched_at}`}
                  to={`/watch/${video.id}`}
                  className="group shrink-0 w-60"
                >
                  <div className="relative aspect-video bg-gray-700 rounded-lg overflow-hidden">
                    {video.thumbnail_url ? (
                      <img
                        src={video.thumbnail_url}
                        alt={video.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-500">
                        No thumbnail
                      </div>
                    )}
                    {video.duration_seconds && (
                      <span className="absolute bottom-2 right-2 bg-black/80 px-1.5 py-0.5 rounded text-xs">
                        {formatDuration(video.duration_seconds)}
                      </span>
                    )}
                  </div>
                  <h3 className="font-medium text-sm mt-2 truncate group-hover:text-blue-400 transition-colors" title={video.title}>
                    {video.title}
                  </h3>
                  <p className="text-xs text-gray-400">{formatDate(video.watched_at)}</p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Tags & Playlists Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tags */}
        <section className="bg-gray-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold">Tags</h2>
            <button
              onClick={() => setShowTagCreator(true)}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 rounded text-xs font-medium"
            >
              + New Tag
            </button>
          </div>

          {tags.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-6">
              No tags yet
            </p>
          ) : (
            <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
              {tags.map((tag) => {
                const color = getTagColor(tag)
                return (
                  <span
                    key={tag}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 ${color.bg} ${color.hover} ${color.text} text-sm rounded-full transition-colors`}
                  >
                    {tag}
                    <button
                      onClick={() => handleDeleteTagClick(null, tag)}
                      className="hover:text-red-300 text-xs"
                      title="Delete tag"
                    >
                      ✕
                    </button>
                  </span>
                )
              })}
            </div>
          )}
        </section>

        {/* Playlists */}
        <section className="bg-gray-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold">Playlists</h2>
            <button
              onClick={() => setShowPlaylistCreator(true)}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 rounded text-xs font-medium"
            >
              + New Playlist
            </button>
          </div>

          {playlists.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-6">
              No playlists yet
            </p>
          ) : (
            <div className="space-y-2 max-h-32 overflow-y-auto">
              {playlists.map((playlist) => (
                <div key={playlist.id} className="flex items-center justify-between p-2 bg-gray-700 hover:bg-gray-600 rounded">
                  <Link
                    to={`/playlists/${playlist.id}`}
                    className="flex-1 min-w-0 hover:text-blue-400 transition-colors"
                  >
                    <h3 className="font-medium text-sm truncate">{playlist.name}</h3>
                    <p className="text-xs text-gray-400">{playlist.video_count || 0} videos</p>
                  </Link>
                  <button
                    onClick={() => handleDeletePlaylistClick(playlist.id, playlist.name)}
                    className="text-gray-400 hover:text-red-400 ml-2 text-xs"
                    title="Delete playlist"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modals */}
      {showTagCreator && (
        <TagCreator
          onClose={() => setShowTagCreator(false)}
          onCreated={handleTagCreated}
        />
      )}

      {showPlaylistCreator && (
        <PlaylistCreator
          onClose={() => setShowPlaylistCreator(false)}
          onCreated={handlePlaylistCreated}
        />
      )}

      <Modal
        isOpen={confirmClearHistory}
        onClose={() => setConfirmClearHistory(false)}
        type="confirm"
        title="Clear Watch History"
        message="Are you sure you want to clear your entire watch history? This cannot be undone."
        onConfirm={handleClearHistoryConfirm}
        confirmText="Yes, Clear"
        cancelText="Cancel"
      />

      <Modal
        isOpen={confirmDeleteTag.isOpen}
        onClose={() => setConfirmDeleteTag({ isOpen: false, tagId: null, tagName: '' })}
        type="confirm"
        title="Delete Tag"
        message={`Are you sure you want to delete the tag "${confirmDeleteTag.tagName}"?`}
        onConfirm={handleDeleteTagConfirm}
        confirmText="Yes, Delete"
        cancelText="Cancel"
      />

      <Modal
        isOpen={confirmDeletePlaylist.isOpen}
        onClose={() => setConfirmDeletePlaylist({ isOpen: false, playlistId: null, playlistName: '' })}
        type="confirm"
        title="Delete Playlist"
        message={`Are you sure you want to delete the playlist "${confirmDeletePlaylist.playlistName}"?`}
        onConfirm={handleDeletePlaylistConfirm}
        confirmText="Yes, Delete"
        cancelText="Cancel"
      />

      <Modal
        isOpen={errorModal.isOpen}
        onClose={() => setErrorModal({ isOpen: false, message: '' })}
        type="error"
        title="Error"
        message={errorModal.message}
      />
    </div>
  )
}
