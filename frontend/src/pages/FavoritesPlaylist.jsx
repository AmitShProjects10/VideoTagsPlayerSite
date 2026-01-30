import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getFavorites } from '../api/favorites'
import { usePlayer } from '../contexts/PlayerContext'

function formatDuration(seconds) {
  if (!seconds) return '--:--'
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export default function FavoritesPlaylist() {
  const { playPlaylist } = usePlayer()
  const [favorites, setFavorites] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadFavorites()
  }, [])

  async function loadFavorites() {
    try {
      const data = await getFavorites()
      setFavorites(data)
    } catch (err) {
      console.error('Failed to load favorites:', err)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <p className="text-gray-400">Loading favorites...</p>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <div className="text-3xl">★</div>
            <h1 className="text-2xl font-bold">Favorites</h1>
            <span className="text-xs bg-red-700 px-2 py-1 rounded">System Playlist</span>
          </div>
          <p className="text-gray-400">Your favorite videos</p>
          <p className="text-gray-500 text-sm mt-2">
            {favorites.length} video{favorites.length !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {favorites.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-400 text-lg mb-2">No favorites yet</p>
          <p className="text-gray-500 text-sm">
            Mark videos as favorite from the <Link to="/" className="text-blue-400 hover:text-blue-300">library</Link>
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {favorites.map((video, index) => (
            <div key={video.id} className="bg-gray-800 hover:bg-gray-700 rounded-lg p-3 flex gap-3 items-center transition-colors">
              <div className="text-gray-500 text-xs w-5 shrink-0 text-center">
                {index + 1}
              </div>
              <div
                onClick={() => playPlaylist(favorites, index, 'Favorites', 'favorites')}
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
                  <div className="absolute top-1 right-1 text-red-400 text-lg drop-shadow-lg">★</div>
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
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
