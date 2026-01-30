import { useState, useEffect, useRef } from 'react'
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom'
import { fetchVideo, fetchVideos } from '../api/videos'
import { recordWatch } from '../api/history'
import { getPlaylist } from '../api/playlists'
import { usePlayer } from '../contexts/PlayerContext'

function formatDuration(seconds) {
  if (!seconds) return '--:--'
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export default function Watch() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const playlistId = searchParams.get('playlist')
  const navigate = useNavigate()
  const {
    playVideo,
    playPlaylist,
    jumpToIndex,
    currentVideo: contextVideo,
    playlist: contextPlaylist,
    currentTime: contextCurrentTime,
    setPlayerMode,
    playNext,
    playPrevious,
    setRepeat,
    setRandom,
    getRepeat,
    getRandom
  } = usePlayer()

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [localRepeat, setLocalRepeat] = useState(() => getRepeat())
  const [localRandom, setLocalRandom] = useState(() => getRandom())
  const [showPlaylist, setShowPlaylist] = useState(false)
  const watchRecorded = useRef(false)

  // Track current URL id to detect when URL changes vs when context changes
  const currentUrlId = useRef(id)

  // Set player mode to 'full' when Watch page mounts, 'mini' when unmounts
  useEffect(() => {
    setPlayerMode('full')
    return () => {
      setPlayerMode('mini')
    }
  }, [setPlayerMode])

  // Sync URL with context video - ONLY when context changes via next/prev buttons
  useEffect(() => {
    // Don't sync if we're currently loading
    if (loading) return

    // If URL just changed (user navigation), update our tracking and don't navigate
    if (currentUrlId.current !== id) {
      currentUrlId.current = id
      return
    }

    // URL hasn't changed, but context video differs - this means next/prev was pressed
    if (contextVideo && contextVideo.id !== id) {
      console.log('Context video changed via next/prev, navigating to:', contextVideo.id)
      currentUrlId.current = contextVideo.id
      const newUrl = playlistId ? `/watch/${contextVideo.id}?playlist=${playlistId}` : `/watch/${contextVideo.id}`
      navigate(newUrl, { replace: true })
    }
  }, [contextVideo?.id, id, playlistId, navigate, loading])

  // Load video and start playback in context if needed
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    async function load() {
      // If context already has this video AND the correct playlist, we're good
      const hasCorrectPlaylist = playlistId
        ? contextPlaylist?.id === playlistId
        : contextPlaylist?.name === 'Library'

      if (contextVideo?.id === id && hasCorrectPlaylist) {
        if (!watchRecorded.current) {
          try {
            await recordWatch(id)
            watchRecorded.current = true
          } catch (err) {
            console.error('Failed to record watch:', err)
          }
        }
        return
      }

      // If same playlist but different video, just jump to it
      if (hasCorrectPlaylist && contextPlaylist) {
        const videoIndex = contextPlaylist.videos.findIndex(v => v.id === id)
        if (videoIndex !== -1) {
          console.log('Jumping to video in current playlist:', contextPlaylist.videos[videoIndex].title)
          jumpToIndex(videoIndex)

          if (!watchRecorded.current) {
            try {
              await recordWatch(id)
              watchRecorded.current = true
            } catch (err) {
              console.error('Failed to record watch:', err)
            }
          }
          return
        }
      }

      // Need to load and start this video
      setLoading(true)
      try {
        const data = await fetchVideo(id)

        // Record watch history
        if (!watchRecorded.current) {
          try {
            await recordWatch(id)
            watchRecorded.current = true
          } catch (err) {
            console.error('Failed to record watch:', err)
          }
        }

        // Load playlist/library and start playback
        if (playlistId) {
          const playlistData = await getPlaylist(playlistId)
          const videos = playlistData.videos || []
          const currentIndex = videos.findIndex(v => v.id === id)
          if (currentIndex !== -1) {
            playPlaylist(videos, currentIndex, playlistData.name, playlistId)
          } else {
            playVideo(data)
          }
        } else {
          const allVideos = await fetchVideos()
          const completed = allVideos.filter(v => v.status === 'completed')
          const currentIndex = completed.findIndex(v => v.id === id)
          if (currentIndex !== -1) {
            playPlaylist(completed, currentIndex, 'Library', '')
          } else {
            playVideo(data)
          }
        }
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    load()
    watchRecorded.current = false
  }, [id, playlistId])

  // Sync local UI state with context (for button display)
  useEffect(() => {
    const interval = setInterval(() => {
      const currentRepeat = getRepeat()
      const currentRandom = getRandom()
      if (currentRepeat !== localRepeat) setLocalRepeat(currentRepeat)
      if (currentRandom !== localRandom) setLocalRandom(currentRandom)
    }, 500)
    return () => clearInterval(interval)
  }, [localRepeat, localRandom, getRepeat, getRandom])

  // Use context video and playlist
  const video = contextVideo
  const currentPlaylist = contextPlaylist?.videos ?? []
  const playlist = contextPlaylist ? { name: contextPlaylist.name, id: contextPlaylist.id } : null

  if (loading) {
    return <p className="text-gray-400">Loading...</p>
  }

  if (error) {
    return (
      <div className="text-center">
        <p className="text-red-400 mb-4">{error}</p>
        <Link to="/" className="text-blue-400 hover:underline">
          Back to Library
        </Link>
      </div>
    )
  }

  if (!video) {
    return <p className="text-gray-400">Loading video...</p>
  }

  if (video.status !== 'completed') {
    return (
      <div className="text-center">
        <p className="text-gray-400 mb-4">Video not available for playback</p>
        <Link to="/" className="text-blue-400 hover:underline">
          Back to Library
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      {/* Navigation */}
      <div className="flex items-center gap-3">
        {playlistId && playlist ? (
          <>
            <Link to={`/playlists/${playlistId}`} className="text-blue-400 hover:underline text-sm">
              ← Back to Playlist
            </Link>
            <span className="text-gray-600">|</span>
            <Link to="/" className="text-blue-400 hover:underline text-sm">
              Library
            </Link>
          </>
        ) : (
          <Link to="/" className="text-blue-400 hover:underline text-sm">
            ← Back to Library
          </Link>
        )}
      </div>

      {/* Current Video Info */}
      <div className="bg-gray-800 rounded-lg p-4">
        <h1 className="text-xl font-bold">{video.title}</h1>
        <div className="flex gap-4 mt-2 text-gray-400 text-sm">
          {video.resolution && <span>{video.resolution}</span>}
          <span>{formatDuration(video.duration_seconds)}</span>
          <span>{formatDuration(Math.floor(contextCurrentTime))} elapsed</span>
        </div>
      </div>

      {/* Flow Controls */}
      <div className="bg-gray-800 rounded-lg p-4">
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={playPrevious}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors font-medium"
            title="Previous video"
          >
            ⏮️ Previous
          </button>

          <button
            onClick={() => {
              const newRandom = !localRandom
              setLocalRandom(newRandom)
              setRandom(newRandom)
            }}
            className={`px-4 py-2 rounded-lg transition-colors font-medium ${
              localRandom
                ? 'bg-purple-600 hover:bg-purple-700 text-white'
                : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
            }`}
            title={localRandom ? 'Random mode enabled' : 'Random mode disabled'}
          >
            🎲 Random
          </button>

          <button
            onClick={() => {
              const newRepeat = !localRepeat
              setLocalRepeat(newRepeat)
              setRepeat(newRepeat)
            }}
            className={`px-4 py-2 rounded-lg transition-colors font-medium ${
              localRepeat
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
            }`}
            title={localRepeat ? 'Repeat enabled' : 'Repeat disabled'}
          >
            🔁 Repeat
          </button>

          <button
            onClick={playNext}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors font-medium"
            title="Next video"
          >
            ⏭️ Next
          </button>
        </div>

        <div className="text-center text-gray-500 text-xs mt-3">
          {currentPlaylist.length > 0 && (
            <p>{currentPlaylist.length} video{currentPlaylist.length !== 1 ? 's' : ''} in playlist</p>
          )}
        </div>

        {/* Playlist Toggle */}
        <div className="mt-3 text-center">
          <button
            onClick={() => setShowPlaylist(!showPlaylist)}
            className="text-sm text-gray-400 hover:text-gray-300 transition-colors"
          >
            {showPlaylist ? '▼ Hide Playlist' : '▶ Show Playlist'} ({currentPlaylist.length} videos)
          </button>
        </div>
      </div>

      {/* Current Playlist Display */}
      {showPlaylist && currentPlaylist.length > 0 && (
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className="text-lg font-semibold mb-3">
            {playlistId && playlist ? (
              <>
                {playlist.name}
                {localRandom && !localRepeat && <span className="text-sm text-purple-400 ml-2">(Shuffled)</span>}
                {localRepeat && <span className="text-sm text-blue-400 ml-2">(Repeat)</span>}
              </>
            ) : (
              <>
                Current Playlist
                {localRandom && !localRepeat && <span className="text-sm text-purple-400 ml-2">(Shuffled)</span>}
                {localRepeat && <span className="text-sm text-blue-400 ml-2">(Repeat)</span>}
              </>
            )}
          </h3>
          <div className="space-y-1 max-h-96 overflow-y-auto">
            {currentPlaylist.map((v, index) => (
              <div
                key={`${v.id}-${index}`}
                className={`flex items-center gap-3 p-2 rounded transition-colors ${
                  v.id === id
                    ? 'bg-blue-600/30 border border-blue-500/50'
                    : 'hover:bg-gray-700 cursor-pointer'
                }`}
                onClick={() => {
                  if (v.id !== id) {
                    const url = playlistId ? `/watch/${v.id}?playlist=${playlistId}` : `/watch/${v.id}`
                    navigate(url)
                  }
                }}
              >
                <span className="text-gray-500 text-sm w-8 text-right">
                  {index + 1}
                </span>
                <div className="relative w-20 aspect-video bg-gray-700 rounded shrink-0">
                  {v.thumbnail_url ? (
                    <img
                      src={v.thumbnail_url}
                      alt={v.title}
                      className="w-full h-full object-cover rounded"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                      No thumb
                    </div>
                  )}
                  {v.id === id && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded">
                      <span className="text-2xl">▶️</span>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className={`text-sm truncate ${v.id === id ? 'font-semibold text-blue-400' : 'text-gray-300'}`}>
                    {v.title || 'Untitled'}
                  </h4>
                  {v.resolution && (
                    <p className="text-xs text-gray-500">{v.resolution} • {formatDuration(v.duration_seconds)}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
