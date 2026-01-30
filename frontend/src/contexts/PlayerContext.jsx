import { createContext, useContext, useState, useRef } from 'react'

const PlayerContext = createContext()

export function usePlayer() {
  const context = useContext(PlayerContext)
  if (!context) {
    throw new Error('usePlayer must be used within PlayerProvider')
  }
  return context
}

export function PlayerProvider({ children }) {
  const [currentVideo, setCurrentVideo] = useState(null)
  const [isPlaying, setIsPlaying] = useState(false)
  // playlist structure:
  // - videos: currently displayed playlist
  // - currentIndex: current position in videos
  // - name, id: playlist metadata
  // - originalVideos: TRUE original order (never changes until new playlist)
  // - shuffledVideos: shuffled order (persists until random is disabled)
  const [playlist, setPlaylist] = useState(null)
  const [currentTime, setCurrentTime] = useState(0) // Shared playback position
  // Player mode: 'mini' (bottom bar) or 'full' (watch page)
  // Using single video element - mode only changes CSS, not DOM
  const [playerMode, setPlayerMode] = useState('mini')
  const videoRef = useRef(null)

  // Get random/repeat settings
  function getRepeat() {
    const saved = localStorage.getItem('videoRepeat')
    return saved ? JSON.parse(saved) : false
  }

  function getRandom() {
    const saved = localStorage.getItem('videoRandom')
    return saved ? JSON.parse(saved) : false
  }

  // Set repeat mode
  function setRepeat(enabled) {
    localStorage.setItem('videoRepeat', JSON.stringify(enabled))

    if (!playlist || !currentVideo) return

    const random = getRandom()
    const original = playlist.originalVideos || playlist.videos
    const shuffled = playlist.shuffledVideos

    if (enabled) {
      // Repeat mode: playlist contains only current video
      // Keep shuffledVideos intact for when repeat is disabled
      setPlaylist({
        ...playlist,
        videos: [currentVideo],
        currentIndex: 0,
        originalVideos: original,
        shuffledVideos: shuffled
      })
    } else {
      // Restore playlist - use shuffled if random is on, otherwise original
      const toRestore = (random && shuffled) ? shuffled : original
      const currentIndex = toRestore.findIndex(v => v.id === currentVideo.id)

      setPlaylist({
        ...playlist,
        videos: toRestore,
        currentIndex: currentIndex >= 0 ? currentIndex : 0,
        originalVideos: original,
        shuffledVideos: shuffled
      })
    }
  }

  // Set random mode
  function setRandom(enabled) {
    localStorage.setItem('videoRandom', JSON.stringify(enabled))

    if (!playlist || !currentVideo) return

    const repeat = getRepeat()
    const original = playlist.originalVideos || playlist.videos

    if (enabled) {
      // Shuffle the original playlist
      const shuffled = [...original]
      // Fisher-Yates shuffle
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
      }

      if (repeat) {
        // Repeat is on - keep showing only current video, store shuffled for later
        setPlaylist({
          ...playlist,
          videos: [currentVideo],
          currentIndex: 0,
          originalVideos: original,
          shuffledVideos: shuffled
        })
      } else {
        // Normal mode - show shuffled playlist
        const currentIndex = shuffled.findIndex(v => v.id === currentVideo.id)
        setPlaylist({
          ...playlist,
          videos: shuffled,
          currentIndex: currentIndex >= 0 ? currentIndex : 0,
          originalVideos: original,
          shuffledVideos: shuffled
        })
      }
    } else {
      // Disable random - clear shuffled and restore original
      if (repeat) {
        // Repeat is on - keep showing only current video
        setPlaylist({
          ...playlist,
          videos: [currentVideo],
          currentIndex: 0,
          originalVideos: original,
          shuffledVideos: null
        })
      } else {
        // Normal mode - show original playlist
        const currentIndex = original.findIndex(v => v.id === currentVideo.id)
        setPlaylist({
          ...playlist,
          videos: original,
          currentIndex: currentIndex >= 0 ? currentIndex : 0,
          originalVideos: original,
          shuffledVideos: null
        })
      }
    }
  }

  // Play a single video
  function playVideo(video) {
    setCurrentVideo(video)
    setPlaylist(null)
    setCurrentTime(0) // Reset time for new video
    setIsPlaying(true)
  }

  // Play a playlist starting from a specific video
  function playPlaylist(videos, startIndex = 0, playlistName = '', playlistId = '') {
    if (!videos || videos.length === 0) return

    const random = getRandom()
    const repeat = getRepeat()
    const selectedVideo = videos[startIndex]

    let activeVideos = videos
    let shuffledVideos = null

    // If random is enabled, create shuffled playlist
    if (random) {
      shuffledVideos = [...videos]
      // Fisher-Yates shuffle
      for (let i = shuffledVideos.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledVideos[i], shuffledVideos[j]] = [shuffledVideos[j], shuffledVideos[i]]
      }
      activeVideos = shuffledVideos
    }

    // If repeat is enabled, show only current video
    if (repeat) {
      setPlaylist({
        videos: [selectedVideo],
        currentIndex: 0,
        name: playlistName,
        id: playlistId,
        originalVideos: videos,
        shuffledVideos: shuffledVideos
      })
    } else {
      // Find current video index in active playlist
      const currentIndex = activeVideos.findIndex(v => v.id === selectedVideo.id)
      setPlaylist({
        videos: activeVideos,
        currentIndex: currentIndex >= 0 ? currentIndex : 0,
        name: playlistName,
        id: playlistId,
        originalVideos: videos,
        shuffledVideos: shuffledVideos
      })
    }

    setCurrentVideo(selectedVideo)
    setCurrentTime(0) // Reset time for new video
    setIsPlaying(true)
  }

  // Jump to a specific index in current playlist (without recreating playlist)
  function jumpToIndex(index) {
    if (!playlist || !playlist.videos || index < 0 || index >= playlist.videos.length) return

    setPlaylist({ ...playlist, currentIndex: index })
    setCurrentVideo(playlist.videos[index])
    setCurrentTime(0)
    setIsPlaying(true)
  }

  // Navigate to next video in playlist
  function playNext() {
    if (!playlist || !playlist.videos || playlist.videos.length === 0) return

    // Just go to next in current playlist (already shuffled if random is on)
    const nextIndex = playlist.currentIndex + 1
    const targetIndex = nextIndex >= playlist.videos.length ? 0 : nextIndex
    setPlaylist({ ...playlist, currentIndex: targetIndex })
    setCurrentVideo(playlist.videos[targetIndex])
    setCurrentTime(0)
    setIsPlaying(true)
  }

  // Navigate to previous video in playlist
  function playPrevious() {
    if (!playlist || !playlist.videos || playlist.videos.length === 0) return

    // Just go to previous in current playlist (already shuffled if random is on)
    const prevIndex = playlist.currentIndex - 1
    const targetIndex = prevIndex < 0 ? playlist.videos.length - 1 : prevIndex
    setPlaylist({ ...playlist, currentIndex: targetIndex })
    setCurrentVideo(playlist.videos[targetIndex])
    setCurrentTime(0)
    setIsPlaying(true)
  }

  // Toggle play/pause
  function togglePlayPause() {
    setIsPlaying(!isPlaying)
  }

  // Close player
  function closePlayer() {
    setCurrentVideo(null)
    setPlaylist(null)
    setIsPlaying(false)
    if (videoRef.current) {
      videoRef.current.pause()
    }
  }

  // Handle video end - auto-play next if in playlist
  function handleVideoEnd() {
    if (playlist && playlist.videos && playlist.videos.length > 0) {
      // Just play next (if repeat is on, playlist only has 1 video so it loops)
      playNext()
    } else {
      setIsPlaying(false)
    }
  }

  const value = {
    currentVideo,
    isPlaying,
    setIsPlaying,
    playlist,
    currentTime,
    setCurrentTime,
    playerMode,
    setPlayerMode,
    videoRef,
    playVideo,
    playPlaylist,
    jumpToIndex,
    playNext,
    playPrevious,
    togglePlayPause,
    closePlayer,
    handleVideoEnd,
    setRepeat,
    setRandom,
    getRepeat,
    getRandom,
  }

  return (
    <PlayerContext.Provider value={value}>
      {children}
    </PlayerContext.Provider>
  )
}
