import { usePlayer } from '../contexts/PlayerContext'
import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'

export default function PersistentPlayer() {
  const {
    currentVideo,
    isPlaying,
    playlist,
    currentTime: contextCurrentTime,
    setCurrentTime: setContextCurrentTime,
    playNext,
    playPrevious,
    togglePlayPause,
    closePlayer,
    handleVideoEnd,
    setRepeat,
    setRandom,
    getRepeat,
    getRandom,
  } = usePlayer()

  const navigate = useNavigate()
  const location = useLocation()
  const videoRef = useRef(null)
  const lastMiniVideoId = useRef(null)
  const prevContextTime = useRef(contextCurrentTime)

  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(() => {
    const saved = localStorage.getItem('playerVolume')
    return saved ? parseFloat(saved) : 1
  })
  const [repeat, setRepeatLocal] = useState(() => getRepeat())
  const [random, setRandomLocal] = useState(() => getRandom())

  // Sync local state with context
  useEffect(() => {
    const interval = setInterval(() => {
      setRepeatLocal(getRepeat())
      setRandomLocal(getRandom())
    }, 500)
    return () => clearInterval(interval)
  }, [getRepeat, getRandom])

  const isWatchPage = location.pathname.startsWith('/watch')
  const storageUrl = currentVideo ? `/storage/${currentVideo.storage_path}` : ''

  // Update duration from current video
  useEffect(() => {
    if (currentVideo && currentVideo.duration_seconds) {
      setDuration(currentVideo.duration_seconds)
    }
  }, [currentVideo])

  // Load saved volume
  useEffect(() => {
    if (videoRef.current) {
      const savedVolume = localStorage.getItem('playerVolume')
      if (savedVolume) {
        videoRef.current.volume = parseFloat(savedVolume)
      }
    }
  }, [currentVideo])

  // Track when video element remounts (due to key change) and autoplay if needed
  useEffect(() => {
    if (isWatchPage || !videoRef.current || !currentVideo) return

    const videoEl = videoRef.current
    const isNewVideo = currentVideo.id && lastMiniVideoId.current !== currentVideo.id

    if (isNewVideo) {
      console.log('Mini player loading new video:', currentVideo.title)
      lastMiniVideoId.current = currentVideo.id

      // Video element remounts with new key, so it auto-loads the new source
      // Just wait for it to be ready and autoplay if context says to play
      const onCanPlayHandler = () => {
        if (isPlaying) {
          videoEl.play().catch(err => {
            console.log('Mini player autoplay blocked:', err)
          })
        }
        videoEl.removeEventListener('canplay', onCanPlayHandler)
      }
      videoEl.addEventListener('canplay', onCanPlayHandler)
    }
  }, [currentVideo?.id, isWatchPage, isPlaying])

  // Sync when coming back from Watch page
  const wasOnWatchPage = useRef(isWatchPage)
  const needsSyncAfterLoad = useRef(false)

  useEffect(() => {
    // Detect transition from Watch to mini mode
    if (wasOnWatchPage.current && !isWatchPage) {
      console.log('Detected return from Watch page - will sync after video loads')
      needsSyncAfterLoad.current = true
    }
    wasOnWatchPage.current = isWatchPage
  }, [isWatchPage])

  // Handle video ready - sync time and play state when returning from Watch
  function handleMiniPlayerCanPlay() {
    if (!videoRef.current || !needsSyncAfterLoad.current) return

    const videoEl = videoRef.current
    console.log('Mini player loaded, syncing time:', contextCurrentTime)

    // Sync time from context
    if (contextCurrentTime > 0) {
      videoEl.currentTime = contextCurrentTime
    }

    // Sync play state
    if (isPlaying && videoEl.paused) {
      videoEl.play().catch(err => {
        console.log('Mini player autoplay failed:', err)
      })
    } else if (!isPlaying && !videoEl.paused) {
      videoEl.pause()
    }

    needsSyncAfterLoad.current = false
  }

  // React to play/pause button clicks from mini player controls
  useEffect(() => {
    if (isWatchPage || !videoRef.current) return

    const videoEl = videoRef.current

    if (isPlaying && videoEl.paused) {
      videoEl.play().catch(err => {
        console.log('Play failed:', err)
      })
    } else if (!isPlaying && !videoEl.paused) {
      videoEl.pause()
    }
  }, [isPlaying, isWatchPage])

  // Sync video time when context resets it (for repeat functionality)
  useEffect(() => {
    if (isWatchPage || !videoRef.current) return

    // If context time jumped backwards significantly (like reset to 0), sync it
    if (prevContextTime.current > 1 && contextCurrentTime === 0) {
      videoRef.current.currentTime = 0

      // If should be playing, start playback
      if (isPlaying && videoRef.current.paused) {
        videoRef.current.play().catch(err => {
          console.log('Play after repeat failed:', err)
        })
      }
    }

    prevContextTime.current = contextCurrentTime
  }, [contextCurrentTime, isWatchPage, isPlaying])

  // Update context time as video plays (only when NOT on Watch page)
  function handleTimeUpdate() {
    if (!isWatchPage && videoRef.current) {
      setContextCurrentTime(videoRef.current.currentTime)
    }
  }

  // Handle video end
  function onVideoEnd() {
    if (!isWatchPage) {
      handleVideoEnd()
    }
  }

  // Format time helper
  function formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Handle volume change (saved for future use)
  function handleVolumeChange(e) {
    const newVolume = parseFloat(e.target.value)
    setVolume(newVolume)
    localStorage.setItem('playerVolume', newVolume.toString())
    if (videoRef.current) {
      videoRef.current.volume = newVolume
    }
  }

  // Toggle repeat
  function toggleRepeatLocal() {
    const newRepeat = !repeat
    setRepeatLocal(newRepeat)  // Update local state immediately
    setRepeat(newRepeat)  // Call context setter
  }

  // Toggle random
  function toggleRandomLocal() {
    const newRandom = !random
    setRandomLocal(newRandom)  // Update local state immediately
    setRandom(newRandom)  // Call context setter
  }

  // Navigate to full screen
  function goToFullScreen() {
    if (currentVideo) {
      // Navigate to Watch page - video keeps playing
      navigate(`/watch/${currentVideo.id}${playlist ? `?playlist=${playlist.id}` : ''}`)
    }
  }

  // Check if navigation is possible
  const hasPlaylist = playlist && playlist.videos && playlist.videos.length > 0
  // Allow navigation if we have a playlist (even in repeat mode with 1 video)
  const canNavigate = hasPlaylist

  // Don't render if no video (after all hooks)
  if (!currentVideo) return null

  return (
    <>
      {/* Hidden video element for mini player - only active when NOT on Watch page */}
      {!isWatchPage && (
        <video
          key={currentVideo.id}
          ref={videoRef}
          preload="auto"
          playsInline
          webkit-playsinline="true"
          x5-playsinline="true"
          onTimeUpdate={handleTimeUpdate}
          onEnded={onVideoEnd}
          onCanPlay={handleMiniPlayerCanPlay}
          onPlay={() => {
            // Video started playing (user clicked play in mini player controls)
            if (!isWatchPage) {
              // Don't update context here - togglePlayPause already does it
            }
          }}
          onPause={() => {
            // Video paused (user clicked pause in mini player controls)
            if (!isWatchPage) {
              // Don't update context here - togglePlayPause already does it
            }
          }}
          onError={(e) => {
            console.error('Mini player video error:', e)
          }}
          style={{
            position: 'fixed',
            left: '-9999px',
            top: '-9999px',
            width: '1px',
            height: '1px',
            opacity: 0,
            pointerEvents: 'none'
          }}
        >
          <source src={storageUrl} type="video/mp4" />
        </video>
      )}

      {/* Mini player bar - hidden on Watch page */}
      {!isWatchPage && (
        <div className="fixed bottom-0 left-0 right-0 bg-gray-800 border-t border-gray-700 z-50">

      {/* Progress Bar - display only, seek on Watch page */}
      <div className="absolute top-0 left-0 right-0 w-full h-1 bg-gray-700">
        <div
          className="h-full bg-blue-600"
          style={{
            width: `${duration > 0 ? (contextCurrentTime / duration) * 100 : 0}%`
          }}
        />
      </div>

      {/* Main player bar */}
      <div className="flex items-center gap-3 md:gap-4 p-3 md:p-4 pt-4 md:pt-5">
        {/* Thumbnail - always visible, larger on mobile */}
        <div
          className="w-16 sm:w-20 md:w-24 lg:w-28 aspect-video bg-gray-700 rounded overflow-hidden cursor-pointer hover:opacity-80 transition-opacity shrink-0"
          onClick={goToFullScreen}
          title="Open full screen"
        >
          <img
            src={currentVideo.thumbnail_url}
            alt={currentVideo.title}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Video Info */}
        <div className="flex-1 min-w-0 overflow-hidden">
          <h3
            className="font-medium text-sm md:text-base truncate cursor-pointer hover:text-blue-400 transition-colors"
            onClick={goToFullScreen}
            title={currentVideo.title}
          >
            {currentVideo.title}
          </h3>
          <div className="flex items-center gap-1 md:gap-2 text-xs md:text-sm text-gray-400 mt-1">
            <span className="text-xs sm:text-sm">{formatTime(contextCurrentTime)} / {formatTime(duration)}</span>
            {playlist && (
              <span className="hidden md:inline text-sm truncate">
                • {playlist.name} ({playlist.currentIndex + 1}/{playlist.videos.length})
              </span>
            )}
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center gap-1.5 md:gap-2">
          {/* Random - hidden on mobile */}
          <button
            onClick={toggleRandomLocal}
            className={`hidden md:block px-2 py-1 rounded text-base ${
              random ? 'bg-blue-600 text-white' : 'hover:bg-gray-700 text-gray-400'
            }`}
            title={random ? 'Random: On' : 'Random: Off'}
          >
            🔀
          </button>

          {/* Previous */}
          <button
            onClick={playPrevious}
            disabled={!canNavigate}
            className="px-3 md:px-3 py-2 md:py-2 hover:bg-gray-700 rounded disabled:opacity-30 disabled:cursor-not-allowed text-lg md:text-xl"
            title="Previous"
          >
            ⏮
          </button>

          {/* Play/Pause */}
          <button
            onClick={togglePlayPause}
            className="px-4 md:px-5 py-2 md:py-2.5 bg-blue-600 hover:bg-blue-700 rounded font-medium text-lg md:text-xl"
          >
            {isPlaying ? '⏸' : '▶'}
          </button>

          {/* Next */}
          <button
            onClick={playNext}
            disabled={!canNavigate}
            className="px-3 md:px-3 py-2 md:py-2 hover:bg-gray-700 rounded disabled:opacity-30 disabled:cursor-not-allowed text-lg md:text-xl"
            title="Next"
          >
            ⏭
          </button>

          {/* Repeat - hidden on mobile */}
          <button
            onClick={toggleRepeatLocal}
            className={`hidden md:block px-2 py-1 rounded text-base ${
              repeat ? 'bg-blue-600 text-white' : 'hover:bg-gray-700 text-gray-400'
            }`}
            title={repeat ? 'Repeat: On' : 'Repeat: Off'}
          >
            🔁
          </button>

          {/* Volume - hidden on mobile */}
          <div className="hidden lg:flex items-center gap-2 ml-2">
            <span className="text-sm">🔊</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={volume}
              onChange={handleVolumeChange}
              className="w-20 h-2 bg-gray-700 rounded appearance-none cursor-pointer"
            />
          </div>

          {/* Full Screen */}
          <button
            onClick={goToFullScreen}
            className="px-3 md:px-3 py-2 md:py-2 hover:bg-gray-700 rounded text-lg md:text-xl"
            title="Full Screen"
          >
            ⛶
          </button>

          {/* Close */}
          <button
            onClick={closePlayer}
            className="px-3 md:px-3 py-2 md:py-2 hover:bg-gray-700 rounded text-red-400 text-lg md:text-xl"
            title="Close"
          >
            ✕
          </button>
        </div>
      </div>
        </div>
      )}
    </>
  )
}
