import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getPlaylists, createPlaylist, deletePlaylist } from '../api/playlists'
import { getFavorites } from '../api/favorites'
import Modal from '../components/Modal'

export default function Playlists() {
  const [playlists, setPlaylists] = useState([])
  const [favoritesCount, setFavoritesCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState('')
  const [newPlaylistDescription, setNewPlaylistDescription] = useState('')
  const [creating, setCreating] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState({ isOpen: false, playlistId: null, playlistName: '' })
  const [errorModal, setErrorModal] = useState({ isOpen: false, message: '' })

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    await Promise.all([
      loadPlaylists(),
      loadFavorites()
    ])
  }

  async function loadFavorites() {
    try {
      const data = await getFavorites()
      setFavoritesCount(data.length)
    } catch (err) {
      console.error('Failed to load favorites:', err)
    }
  }

  async function loadPlaylists() {
    try {
      const data = await getPlaylists()
      setPlaylists(data)
    } catch (err) {
      console.error('Failed to load playlists:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleCreatePlaylist(e) {
    e.preventDefault()
    if (!newPlaylistName.trim()) return

    setCreating(true)
    try {
      await createPlaylist(newPlaylistName.trim(), newPlaylistDescription.trim())
      await loadPlaylists()
      setNewPlaylistName('')
      setNewPlaylistDescription('')
      setShowCreateForm(false)
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to create playlist' })
    } finally{
      setCreating(false)
    }
  }

  function handleDeleteClick(playlistId, playlistName) {
    setConfirmDelete({ isOpen: true, playlistId, playlistName })
  }

  async function handleDeleteConfirm() {
    const { playlistId } = confirmDelete
    if (!playlistId) return

    try {
      await deletePlaylist(playlistId)
      await loadPlaylists()
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to delete playlist' })
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Playlists</h1>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors"
        >
          {showCreateForm ? 'Cancel' : '+ New Playlist'}
        </button>
      </div>

      {showCreateForm && (
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-lg font-semibold mb-4">Create New Playlist</h2>
          <form onSubmit={handleCreatePlaylist} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input
                type="text"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                placeholder="Enter playlist name..."
                required
                autoFocus
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Description (optional)</label>
              <textarea
                value={newPlaylistDescription}
                onChange={(e) => setNewPlaylistDescription(e.target.value)}
                placeholder="Enter playlist description..."
                rows={3}
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500 text-white resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={creating || !newPlaylistName.trim()}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 rounded-lg font-medium transition-colors"
            >
              {creating ? 'Creating...' : 'Create Playlist'}
            </button>
          </form>
        </div>
      )}

      {loading ? (
        <p className="text-gray-400">Loading playlists...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {/* Favorites Playlist */}
          <div className="bg-gradient-to-br from-red-900 to-pink-900 rounded-lg overflow-hidden border border-red-700">
            <Link to="/playlists/favorites" className="block">
              <div className="aspect-video bg-gradient-to-br from-red-800 to-pink-800 flex items-center justify-center">
                <div className="text-6xl">★</div>
              </div>
              <div className="p-4">
                <h3 className="font-medium flex items-center gap-2">
                  Favorites
                  <span className="text-xs bg-red-700 px-2 py-0.5 rounded">System</span>
                </h3>
                <p className="text-sm text-gray-300 mt-1">
                  Your favorite videos
                </p>
                <p className="text-xs text-gray-400 mt-2">
                  {favoritesCount} video{favoritesCount !== 1 ? 's' : ''}
                </p>
              </div>
            </Link>
          </div>

          {/* User Playlists */}
          {playlists.map((playlist) => (
            <div key={playlist.id} className="bg-gray-800 rounded-lg overflow-hidden">
              <Link to={`/playlists/${playlist.id}`} className="block">
                <div className="aspect-video bg-gray-700 flex items-center justify-center">
                  <svg
                    className="w-16 h-16 text-gray-600"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
                  </svg>
                </div>
                <div className="p-4">
                  <h3 className="font-medium truncate" title={playlist.name}>
                    {playlist.name}
                  </h3>
                  {playlist.description && (
                    <p className="text-sm text-gray-400 mt-1 line-clamp-2" title={playlist.description}>
                      {playlist.description}
                    </p>
                  )}
                  <p className="text-xs text-gray-500 mt-2">
                    {playlist.video_count} video{playlist.video_count !== 1 ? 's' : ''}
                  </p>
                </div>
              </Link>
              <div className="px-4 pb-4">
                <button
                  onClick={() => handleDeleteClick(playlist.id, playlist.name)}
                  className="text-xs text-red-400 hover:text-red-300"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ isOpen: false, playlistId: null, playlistName: '' })}
        type="confirm"
        title="Delete Playlist"
        message={`Are you sure you want to delete "${confirmDelete.playlistName}"?`}
        onConfirm={handleDeleteConfirm}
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
