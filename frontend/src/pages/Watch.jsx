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
    isPlaying: contextIsPlaying,
    setIsPlaying: setContextIsPlaying,
    currentTime: contextCurrentTime,
    setCurrentTime: setContextCurrentTime,
    handleVideoEnd,
    playNext,
    playPrevious,
    setRepeat,
    setRandom,
    getRepeat,
    getRandom
  } = usePlayer()

  const videoRef = useRef(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [localRepeat, setLocalRepeat] = useState(() => getRepeat())
  const [localRandom, setLocalRandom] = useState(() => getRandom())
  const [showPlaylist, setShowPlaylist] = useState(false)
  const watchRecorded = useRef(false)

  // Track current URL id to detect when URL changes vs when context changes
  const currentUrlId = useRef(id)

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
  // NOTE: Only depends on URL changes (id, playlistId), NOT on context changes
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
        // Keep current play state - don't force playing
        return
      }

      // If same playlist but different video, just jump to it (don't recreate playlist)
      if (hasCorrectPlaylist && contextPlaylist) {
        const videoIndex = contextPlaylist.videos.findIndex(v => v.id === id)
        if (videoIndex !== -1) {
          // Just jump to this video in the current playlist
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

        // Load playlist/library and start playback ONLY if we don't have the right playlist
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


  // Load saved volume when video changes
  useEffect(() => {
    if (videoRef.current) {
      const savedVolume = localStorage.getItem('playerVolume')
      if (savedVolume) {
        videoRef.current.volume = parseFloat(savedVolume)
      }
    }
  }, [video])

  // Sync video time when context resets it (for repeat functionality)
  const prevContextTime = useRef(contextCurrentTime)
  useEffect(() => {
    if (!videoRef.current) return

    // If context time jumped backwards significantly (like reset to 0), sync it
    if (prevContextTime.current > 1 && contextCurrentTime === 0) {
      videoRef.current.currentTime = 0
    }

    prevContextTime.current = contextCurrentTime
  }, [contextCurrentTime])

  // Sync play/pause state with context - runs whenever context state or video changes
  useEffect(() => {
    if (!videoRef.current) return

    const videoEl = videoRef.current

    // Sync video element state to match context
    if (contextIsPlaying && videoEl.paused && videoEl.readyState >= 2) {
      console.log('Watch page: syncing to play')
      videoEl.play().catch(err => {
        if (err.name === 'NotAllowedError') {
          console.log('Autoplay blocked')
          setContextIsPlaying(false)
        }
      })
    } else if (!contextIsPlaying && !videoEl.paused) {
      console.log('Watch page: syncing to pause')
      videoEl.pause()
    }
  }, [contextIsPlaying, setContextIsPlaying, video?.id])

  // Update context time as video plays
  function handleTimeUpdate() {
    if (videoRef.current) {
      setContextCurrentTime(videoRef.current.currentTime)
    }
  }

  // Handle video end
  function onVideoEnd() {
    handleVideoEnd()
  }

  // Handle when video can play - sync volume, time, and play state
  function handleCanPlay() {
    if (!videoRef.current) return

    const videoEl = videoRef.current

    // Load saved volume
    const savedVolume = localStorage.getItem('playerVolume')
    if (savedVolume) {
      videoEl.volume = parseFloat(savedVolume)
    }

    // Sync to context time if available
    if (contextCurrentTime > 0 && Math.abs(videoEl.currentTime - contextCurrentTime) > 1) {
      videoEl.currentTime = contextCurrentTime
    }

    // Sync play state when video is ready
    if (contextIsPlaying && videoEl.paused) {
      console.log('Watch page: auto-playing from handleCanPlay')
      videoEl.play().catch(err => {
        if (err.name === 'NotAllowedError') {
          console.log('Autoplay blocked')
          setContextIsPlaying(false)
        }
      })
    }
  }

  // Auto fullscreen on landscape orientation (mobile) - disabled to prevent conflicts
  // This was interfering with native fullscreen controls
  // useEffect(() => {
  //   const videoElement = videoRef.current
  //   if (!videoElement) return

  //   const handleOrientationChange = () => {
  //     // Check if device is in landscape mode
  //     const isLandscape = window.screen.orientation?.type?.includes('landscape') ||
  //                         window.innerWidth > window.innerHeight

  //     if (isLandscape && !document.fullscreenElement) {
  //       // Enter fullscreen
  //       videoElement.requestFullscreen?.() ||
  //       videoElement.webkitRequestFullscreen?.() ||
  //       videoElement.mozRequestFullScreen?.() ||
  //       videoElement.msRequestFullscreen?.()
  //     } else if (!isLandscape && document.fullscreenElement === videoElement) {
  //       // Exit fullscreen when returning to portrait
  //       document.exitFullscreen?.() ||
  //       document.webkitExitFullscreen?.() ||
  //       document.mozCancelFullScreen?.() ||
  //       document.msExitFullscreen?.()
  //     }
  //   }

  //   // Listen for orientation changes
  //   window.screen.orientation?.addEventListener('change', handleOrientationChange)
  //   window.addEventListener('resize', handleOrientationChange)

  //   return () => {
  //     window.screen.orientation?.removeEventListener('change', handleOrientationChange)
  //     window.removeEventListener('resize', handleOrientationChange)
  //   }
  // }, [])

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

      {/* Video player */}
      <div className="bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '16/9' }}>
        {video && (
          <video
            key={video.id}
            ref={videoRef}
            className="w-full h-full"
            controls
            playsInline
            webkit-playsinline="true"
            x5-playsinline="true"
            preload="auto"
            poster={video.thumbnail_url}
            controlsList="nodownload"
            onCanPlay={handleCanPlay}
            onTimeUpdate={handleTimeUpdate}
            onEnded={onVideoEnd}
            onPlay={() => setContextIsPlaying(true)}
            onPause={() => setContextIsPlaying(false)}
            onError={(e) => {
              console.error('Video error:', e)
              if (videoRef.current) {
                console.log('Video readyState:', videoRef.current.readyState)
                console.log('Video networkState:', videoRef.current.networkState)
                console.log('Video error:', videoRef.current.error)
              }
            }}
            onLoadStart={() => console.log('Video load started')}
            onLoadedData={() => console.log('Video data loaded')}
            onLoadedMetadata={() => console.log('Video metadata loaded')}
          >
            <source src={`/storage/${video.storage_path}`} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        )}
      </div>

      {/* Current Video Info */}
      <div className="bg-gray-800 rounded-lg p-4">
        <h1 className="text-xl font-bold">{video.title}</h1>
        <div className="flex gap-4 mt-2 text-gray-400 text-sm">
          {video.resolution && <span>{video.resolution}</span>}
          <span>{formatDuration(video.duration_seconds)}</span>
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
            title={localRandom ? 'Random mode enabled - will play random video after this one' : 'Random mode disabled'}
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
            title={localRepeat ? 'Repeat enabled - will replay this video' : 'Repeat disabled'}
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
