import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { deleteVideo } from '../api/videos'
import { addToFavorites, removeFromFavorites, checkFavorite } from '../api/favorites'
import { useAuth } from '../contexts/AuthContext'
import { usePlayer } from '../contexts/PlayerContext'
import TagManager from './TagManager'
import PlaylistSelector from './PlaylistSelector'
import Modal from './Modal'

function formatDuration(seconds) {
  if (!seconds) return '--:--'
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

// Only show status badge for failed videos
const statusColors = {
  failed: 'bg-red-500'
}

export default function VideoCard({ video, onDelete, displayMode = 'images', allVideos = [], videoIndex = -1 }) {
  const { user } = useAuth()
  const { playVideo, playPlaylist } = usePlayer()
  const [showPlaylistSelector, setShowPlaylistSelector] = useState(false)
  const [isFavorite, setIsFavorite] = useState(false)
  const [checkingFavorite, setCheckingFavorite] = useState(true)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [errorModal, setErrorModal] = useState({ isOpen: false, message: '' })
  const isPlayable = video.status === 'completed'
  const isFailed = video.status === 'failed'
  const isAdmin = user?.isAdmin || false

  function handleQuickPlay(e) {
    e.preventDefault()
    e.stopPropagation()
    if (isPlayable) {
      // If we have a playlist context, use playPlaylist so next/prev works
      if (allVideos.length > 0 && videoIndex >= 0) {
        playPlaylist(allVideos, videoIndex, 'Library', '')
      } else {
        playVideo(video)
      }
    }
  }

  useEffect(() => {
    async function loadFavoriteStatus() {
      if (!isPlayable) return
      try {
        const status = await checkFavorite(video.id)
        setIsFavorite(status)
      } catch (err) {
        console.error('Failed to check favorite status:', err)
      } finally {
        setCheckingFavorite(false)
      }
    }
    loadFavoriteStatus()
  }, [video.id, isPlayable])

  function handleDeleteClick(e) {
    e.preventDefault()
    e.stopPropagation()
    setDeleteConfirm(true)
  }

  async function handleDeleteConfirm() {
    try {
      await deleteVideo(video.id)
      onDelete?.(video.id)
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message })
    }
  }

  function handleAddToPlaylist(e) {
    e.preventDefault()
    e.stopPropagation()
    setShowPlaylistSelector(true)
  }

  async function handleToggleFavorite(e) {
    e.preventDefault()
    e.stopPropagation()

    try {
      if (isFavorite) {
        await removeFromFavorites(video.id)
        setIsFavorite(false)
      } else {
        await addToFavorites(video.id)
        setIsFavorite(true)
      }
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to update favorites' })
    }
  }

  // List view layout
  if (displayMode === 'list') {
    return (
      <>
        <div className="relative bg-gray-800 rounded-lg overflow-hidden">
          <div className="flex gap-3 p-2">
            {/* Small thumbnail */}
            <div className="relative flex-shrink-0 group">
              {isPlayable ? (
                <div className="relative w-32 h-18 bg-gray-700 cursor-pointer rounded overflow-hidden">
                  <Link to={`/watch/${video.id}`}>
                    {video.thumbnail_url ? (
                      <img
                        src={video.thumbnail_url}
                        alt={video.title || 'Video thumbnail'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                        No thumbnail
                      </div>
                    )}
                    <span className="absolute bottom-1 right-1 bg-black/80 px-1.5 py-0.5 rounded text-xs">
                      {formatDuration(video.duration_seconds)}
                    </span>
                  </Link>
                  {/* Quick Play Button */}
                  <button
                    onClick={handleQuickPlay}
                    className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                    title="Play in mini player"
                  >
                    <span className="text-3xl text-white">▶</span>
                  </button>
                </div>
              ) : (
                <div className="relative w-32 h-18 bg-gray-700 rounded overflow-hidden">
                  {video.thumbnail_url ? (
                    <img
                      src={video.thumbnail_url}
                      alt={video.title || 'Video thumbnail'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                      No thumbnail
                    </div>
                  )}
                  <span className="absolute bottom-1 right-1 bg-black/80 px-1.5 py-0.5 rounded text-xs">
                    {formatDuration(video.duration_seconds)}
                  </span>
                  {isFailed && (
                    <span className={`absolute top-1 left-1 ${statusColors[video.status]} px-1.5 py-0.5 rounded text-xs capitalize`}>
                      {video.status}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Info area */}
            <div className="flex-1 min-w-0 py-1">
              {isPlayable ? (
                <Link to={`/watch/${video.id}`}>
                  <h3 className="font-medium text-sm truncate hover:text-blue-400 transition-colors cursor-pointer" title={video.title}>
                    {video.title || 'Processing...'}
                  </h3>
                </Link>
              ) : (
                <h3 className="font-medium text-sm truncate" title={video.title}>
                  {video.title || 'Processing...'}
                </h3>
              )}

              {video.resolution && (
                <p className="text-gray-400 text-xs mt-0.5">{video.resolution}</p>
              )}
              {isFailed && video.error_message && (
                <p className="text-red-400 text-xs mt-0.5 truncate" title={video.error_message}>
                  {video.error_message}
                </p>
              )}

              {isPlayable && (
                <div className="mt-2 space-y-1.5">
                  <TagManager videoId={video.id} />
                  <div className="flex items-center justify-between">
                    <button
                      onClick={handleAddToPlaylist}
                      className="text-xs text-blue-400 hover:text-blue-300"
                    >
                      + Playlist
                    </button>
                    <button
                      onClick={handleToggleFavorite}
                      disabled={checkingFavorite}
                      className={`text-2xl ${
                        isFavorite
                          ? 'text-red-400 hover:text-red-300'
                          : 'text-gray-400 hover:text-red-400'
                      } transition-colors disabled:opacity-50`}
                      title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                    >
                      {isFavorite ? '★' : '☆'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Delete button */}
            {isAdmin && (isFailed || isPlayable) && (
              <button
                onClick={handleDeleteClick}
                className="flex-shrink-0 self-start bg-red-600 hover:bg-red-700 p-1.5 rounded text-xs"
                title="Delete video"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {showPlaylistSelector && (
          <PlaylistSelector
            videoId={video.id}
            onClose={() => setShowPlaylistSelector(false)}
          />
        )}

        <Modal
          isOpen={deleteConfirm}
          onClose={() => setDeleteConfirm(false)}
          type="confirm"
          title="Delete Video"
          message={`Are you sure you want to delete "${video.title || 'this video'}"?`}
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
      </>
    )
  }

  // Grid view (compact) layout
  if (displayMode === 'grid') {
    return (
      <>
        <div className="relative bg-gray-800 rounded-lg">
          {/* Clickable thumbnail area */}
          <div className="overflow-hidden rounded-t-lg group">
            {isPlayable ? (
              <div className="relative aspect-video bg-gray-700 cursor-pointer">
                <Link to={`/watch/${video.id}`}>
                  {video.thumbnail_url ? (
                    <img
                      src={video.thumbnail_url}
                      alt={video.title || 'Video thumbnail'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                      No thumbnail
                    </div>
                  )}
                  <span className="absolute bottom-1 right-1 bg-black/80 px-1.5 py-0.5 rounded text-xs">
                    {formatDuration(video.duration_seconds)}
                  </span>
                </Link>
                {/* Quick Play Button */}
                <button
                  onClick={handleQuickPlay}
                  className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                  title="Play in mini player"
                >
                  <span className="text-4xl text-white">▶</span>
                </button>
              </div>
            ) : (
              <div className="relative aspect-video bg-gray-700">
                {video.thumbnail_url ? (
                  <img
                    src={video.thumbnail_url}
                    alt={video.title || 'Video thumbnail'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                    No thumbnail
                  </div>
                )}
                <span className="absolute bottom-1 right-1 bg-black/80 px-1.5 py-0.5 rounded text-xs">
                  {formatDuration(video.duration_seconds)}
                </span>
                {isFailed && (
                  <span className={`absolute top-1 left-1 ${statusColors[video.status]} px-1.5 py-0.5 rounded text-xs capitalize`}>
                    {video.status}
                  </span>
                )}
              </div>
            )}

            {/* Delete button */}
            {isAdmin && (isFailed || isPlayable) && (
              <button
                onClick={handleDeleteClick}
                className="absolute top-1 right-1 bg-red-600 hover:bg-red-700 p-1 rounded text-xs z-10"
                title="Delete video"
              >
                ✕
              </button>
            )}
          </div>

          <div className="p-2">
            {/* Clickable title area */}
            {isPlayable ? (
              <Link to={`/watch/${video.id}`}>
                <h3 className="font-medium text-xs truncate hover:text-blue-400 transition-colors cursor-pointer" title={video.title}>
                  {video.title || 'Processing...'}
                </h3>
              </Link>
            ) : (
              <h3 className="font-medium text-xs truncate" title={video.title}>
                {video.title || 'Processing...'}
              </h3>
            )}

            {video.resolution && (
              <p className="text-gray-400 text-xs mt-0.5">{video.resolution}</p>
            )}
            {isFailed && video.error_message && (
              <p className="text-red-400 text-xs mt-0.5 truncate" title={video.error_message}>
                {video.error_message}
              </p>
            )}

            {/* Compact interactive area */}
            {isPlayable && (
              <div className="mt-2 space-y-1.5">
                <TagManager videoId={video.id} />
                <div className="flex items-center justify-between text-xs">
                  <button
                    onClick={handleAddToPlaylist}
                    className="text-blue-400 hover:text-blue-300"
                  >
                    + Playlist
                  </button>
                  <button
                    onClick={handleToggleFavorite}
                    disabled={checkingFavorite}
                    className={`text-2xl ${
                      isFavorite
                        ? 'text-red-400 hover:text-red-300'
                        : 'text-gray-400 hover:text-red-400'
                    } transition-colors disabled:opacity-50`}
                    title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  >
                    {isFavorite ? '★' : '☆'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {showPlaylistSelector && (
          <PlaylistSelector
            videoId={video.id}
            onClose={() => setShowPlaylistSelector(false)}
          />
        )}

        <Modal
          isOpen={deleteConfirm}
          onClose={() => setDeleteConfirm(false)}
          type="confirm"
          title="Delete Video"
          message={`Are you sure you want to delete "${video.title || 'this video'}"?`}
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
      </>
    )
  }

  // Images view (default, current style)
  return (
    <>
      <div className="relative bg-gray-800 rounded-lg">
        {/* Clickable thumbnail area */}
        <div className="overflow-hidden rounded-t-lg group">
          {isPlayable ? (
            <div className="relative aspect-video bg-gray-700 cursor-pointer">
              <Link to={`/watch/${video.id}`}>
                {video.thumbnail_url ? (
                  <img
                    src={video.thumbnail_url}
                    alt={video.title || 'Video thumbnail'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-500">
                    No thumbnail
                  </div>
                )}
                <span className="absolute bottom-2 right-2 bg-black/80 px-2 py-1 rounded text-xs">
                  {formatDuration(video.duration_seconds)}
                </span>
              </Link>
              {/* Quick Play Button */}
              <button
                onClick={handleQuickPlay}
                className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                title="Play in mini player"
              >
                <span className="text-5xl text-white">▶</span>
              </button>
            </div>
          ) : (
            <div className="relative aspect-video bg-gray-700">
              {video.thumbnail_url ? (
                <img
                  src={video.thumbnail_url}
                  alt={video.title || 'Video thumbnail'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-500">
                  No thumbnail
                </div>
              )}
              <span className="absolute bottom-2 right-2 bg-black/80 px-2 py-1 rounded text-xs">
                {formatDuration(video.duration_seconds)}
              </span>
              {isFailed && (
                <span className={`absolute top-2 left-2 ${statusColors[video.status]} px-2 py-1 rounded text-xs capitalize`}>
                  {video.status}
                </span>
              )}
            </div>
          )}

          {/* Delete button outside the link (admin only) */}
          {isAdmin && (isFailed || isPlayable) && (
            <button
              onClick={handleDeleteClick}
              className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 p-1.5 rounded text-xs z-10"
              title="Delete video"
            >
              ✕
            </button>
          )}
        </div>

        <div className="p-3 overflow-visible relative z-10">
          {/* Clickable title area */}
          {isPlayable ? (
            <Link to={`/watch/${video.id}`}>
              <h3 className="font-medium truncate hover:text-blue-400 transition-colors cursor-pointer" title={video.title}>
                {video.title || 'Processing...'}
              </h3>
            </Link>
          ) : (
            <h3 className="font-medium truncate" title={video.title}>
              {video.title || 'Processing...'}
            </h3>
          )}

          {video.resolution && (
            <p className="text-gray-400 text-sm mt-1">{video.resolution}</p>
          )}
          {isFailed && video.error_message && (
            <p className="text-red-400 text-xs mt-1 truncate" title={video.error_message}>
              {video.error_message}
            </p>
          )}

          {/* Non-clickable interactive area */}
          {isPlayable && (
            <div className="mt-3 space-y-2">
              <TagManager videoId={video.id} />
              <div className="flex items-center justify-between">
                <button
                  onClick={handleAddToPlaylist}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  + Add to Playlist
                </button>
                <button
                  onClick={handleToggleFavorite}
                  disabled={checkingFavorite}
                  className={`text-2xl ${
                    isFavorite
                      ? 'text-red-400 hover:text-red-300'
                      : 'text-gray-400 hover:text-red-400'
                  } transition-colors disabled:opacity-50`}
                  title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                >
                  {isFavorite ? '★' : '☆'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showPlaylistSelector && (
        <PlaylistSelector
          videoId={video.id}
          onClose={() => setShowPlaylistSelector(false)}
        />
      )}

      <Modal
        isOpen={deleteConfirm}
        onClose={() => setDeleteConfirm(false)}
        type="confirm"
        title="Delete Video"
        message={`Are you sure you want to delete "${video.title || 'this video'}"?`}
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
    </>
  )
}
