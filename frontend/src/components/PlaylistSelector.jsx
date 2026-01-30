import { useState, useEffect } from 'react'
import { getPlaylists, addVideoToPlaylist, createPlaylist } from '../api/playlists'
import Modal from './Modal'

export default function PlaylistSelector({ videoId, onClose }) {
  const [playlists, setPlaylists] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState('')
  const [creating, setCreating] = useState(false)
  const [successModal, setSuccessModal] = useState({ isOpen: false, message: '' })
  const [errorModal, setErrorModal] = useState({ isOpen: false, message: '' })

  useEffect(() => {
    loadPlaylists()
  }, [])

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

  async function handleAddToPlaylist(playlistId) {
    try {
      await addVideoToPlaylist(playlistId, videoId)
      setSuccessModal({ isOpen: true, message: 'Video added to playlist!' })
      setTimeout(() => {
        if (onClose) onClose()
      }, 1500)
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to add to playlist' })
    }
  }

  async function handleCreatePlaylist() {
    if (!newPlaylistName.trim()) return

    setCreating(true)
    try {
      const playlist = await createPlaylist(newPlaylistName.trim())
      await addVideoToPlaylist(playlist.id, videoId)
      setSuccessModal({ isOpen: true, message: 'Playlist created and video added!' })
      setTimeout(() => {
        if (onClose) onClose()
      }, 1500)
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to create playlist' })
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Add to Playlist</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl">
            ×
          </button>
        </div>

        {loading ? (
          <p className="text-gray-400 text-center py-4">Loading playlists...</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto mb-4">
            {playlists.length === 0 ? (
              <p className="text-gray-400 text-sm text-center py-4">
                No playlists yet. Create one below!
              </p>
            ) : (
              playlists.map((playlist) => (
                <button
                  key={playlist.id}
                  onClick={() => handleAddToPlaylist(playlist.id)}
                  className="w-full text-left px-4 py-3 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
                >
                  <p className="font-medium">{playlist.name}</p>
                  {playlist.description && (
                    <p className="text-sm text-gray-400 mt-1">{playlist.description}</p>
                  )}
                  <p className="text-xs text-gray-500 mt-1">
                    {playlist.video_count} video{playlist.video_count !== 1 ? 's' : ''}
                  </p>
                </button>
              ))
            )}
          </div>
        )}

        <div className="border-t border-gray-700 pt-4">
          {showCreateForm ? (
            <div className="space-y-3">
              <input
                type="text"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreatePlaylist()}
                placeholder="Playlist name..."
                autoFocus
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500 text-white"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleCreatePlaylist}
                  disabled={creating || !newPlaylistName.trim()}
                  className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 rounded-lg font-medium transition-colors"
                >
                  {creating ? 'Creating...' : 'Create & Add'}
                </button>
                <button
                  onClick={() => {
                    setShowCreateForm(false)
                    setNewPlaylistName('')
                  }}
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowCreateForm(true)}
              className="w-full py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm transition-colors"
            >
              + Create New Playlist
            </button>
          )}
        </div>
      </div>

      <Modal
        isOpen={successModal.isOpen}
        onClose={() => setSuccessModal({ isOpen: false, message: '' })}
        type="success"
        title="Success"
        message={successModal.message}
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
