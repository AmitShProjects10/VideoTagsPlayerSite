import { useState, useEffect, useRef } from 'react'
import { cancelDownload, fetchVideos } from '../api/videos'
import Modal from './Modal'

export default function DownloadsSidebar({ videos = [] }) {
  const [progress, setProgress] = useState({})
  const [connectionStatus, setConnectionStatus] = useState('connected') // 'connected', 'reconnecting', 'disconnected'
  const [isExpanded, setIsExpanded] = useState(() => {
    const saved = localStorage.getItem('downloadsSidebarExpanded')
    return saved !== null ? JSON.parse(saved) : true
  })
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, videoId: null })
  const [errorModal, setErrorModal] = useState({ isOpen: false, message: '' })
  const [allVideos, setAllVideos] = useState([])
  const eventSourceRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)
  const reconnectAttemptsRef = useRef(0)

  // Fetch videos when component mounts (for global persistence)
  useEffect(() => {
    async function loadVideos() {
      try {
        const data = await fetchVideos()
        setAllVideos(data)
      } catch (err) {
        console.error('Failed to load videos:', err)
      }
    }
    // Only fetch if no videos were passed as prop
    if (videos.length === 0) {
      loadVideos()
      // Refresh every 5 seconds
      const interval = setInterval(loadVideos, 5000)
      return () => clearInterval(interval)
    }
  }, [videos.length])

  // Persist sidebar state
  useEffect(() => {
    localStorage.setItem('downloadsSidebarExpanded', JSON.stringify(isExpanded))
  }, [isExpanded])

  useEffect(() => {
    let isSubscribed = true

    function connect() {
      if (!isSubscribed) return

      try {
        // Get token from localStorage for SSE authentication
        const token = localStorage.getItem('auth_token')
        const url = token
          ? `/api/videos/progress?token=${encodeURIComponent(token)}`
          : '/api/videos/progress'

        const eventSource = new EventSource(url)
        eventSourceRef.current = eventSource

        eventSource.onopen = () => {
          if (isSubscribed) {
            setConnectionStatus('connected')
            reconnectAttemptsRef.current = 0
          }
        }

        eventSource.onmessage = (event) => {
          if (!isSubscribed) return
          try {
            const data = JSON.parse(event.data)
            setProgress(data)
            setConnectionStatus('connected')
          } catch (e) {
            console.error('Failed to parse progress:', e)
          }
        }

        eventSource.onerror = () => {
          if (!isSubscribed) return

          eventSource.close()
          eventSourceRef.current = null

          // Calculate backoff delay (exponential: 1s, 2s, 4s, 8s, max 30s)
          const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30000)
          reconnectAttemptsRef.current++

          setConnectionStatus('reconnecting')

          // Try to reconnect after delay
          reconnectTimeoutRef.current = setTimeout(() => {
            if (isSubscribed) {
              connect()
            }
          }, delay)

          // If can't reconnect after 5 attempts (31 seconds), show disconnected
          if (reconnectAttemptsRef.current > 5) {
            setConnectionStatus('disconnected')
          }
        }
      } catch (err) {
        console.error('Failed to create EventSource:', err)
        setConnectionStatus('disconnected')
      }
    }

    connect()

    return () => {
      isSubscribed = false
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
        eventSourceRef.current = null
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
    }
  }, [])

  // Use passed videos if available, otherwise use fetched videos
  const videoList = videos.length > 0 ? videos : allVideos

  // Get video info for downloads in progress
  const activeDownloads = Object.entries(progress).map(([videoId, prog]) => {
    const video = videoList.find(v => v.id === videoId)
    return {
      id: videoId,
      title: video?.title || 'Loading...',
      thumbnail: video?.thumbnail_url,
      ...prog
    }
  })

  function handleCancelClick(videoId) {
    setConfirmModal({ isOpen: true, videoId })
  }

  async function handleCancelConfirm() {
    const videoId = confirmModal.videoId
    if (!videoId) return

    try {
      await cancelDownload(videoId)
      // Remove from local progress state immediately
      setProgress(prev => {
        const newProgress = { ...prev }
        delete newProgress[videoId]
        return newProgress
      })
    } catch (err) {
      setErrorModal({
        isOpen: true,
        message: err.message
      })
    }
  }

  // Check if there are any processing videos in the videos list
  const hasProcessingVideos = videoList.some(v => v.status === 'processing' || v.status === 'pending')

  // Only show sidebar if there are active downloads OR processing videos
  if (activeDownloads.length === 0 && !hasProcessingVideos) {
    return null
  }

  return (
    <div className="fixed bottom-4 right-4 w-80 bg-gray-800 rounded-lg shadow-xl border border-gray-700 overflow-hidden z-50">
      <div className={`px-4 py-3 border-b border-gray-600 ${
        connectionStatus === 'connected' ? 'bg-gray-700' :
        connectionStatus === 'reconnecting' ? 'bg-yellow-900' :
        'bg-red-900'
      }`}>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold flex items-center gap-2">
            {connectionStatus === 'connected' && (
              <>
                <span className="animate-pulse">●</span>
                Downloads ({activeDownloads.length})
              </>
            )}
            {connectionStatus === 'reconnecting' && (
              <>
                <span className="animate-spin">⟳</span>
                Reconnecting...
              </>
            )}
            {connectionStatus === 'disconnected' && (
              <>
                <span>⚠</span>
                Server Disconnected
              </>
            )}
          </h3>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-gray-400 hover:text-white transition-colors"
            title={isExpanded ? 'Minimize' : 'Expand'}
          >
            {isExpanded ? '▼' : '▲'}
          </button>
        </div>
      </div>

      {isExpanded && (
        connectionStatus === 'disconnected' ? (
          <div className="p-4 text-center text-gray-400">
            <p className="text-sm">Unable to connect to server.</p>
            <p className="text-xs mt-1">Please check if the backend is running.</p>
          </div>
        ) : activeDownloads.length > 0 ? (
          <div className="max-h-80 overflow-y-auto">
            {activeDownloads.map((download) => (
              <div key={download.id} className="p-3 border-b border-gray-700 last:border-b-0">
                <div className="flex gap-3">
                  {download.thumbnail && (
                    <img
                      src={download.thumbnail}
                      alt=""
                      className="w-16 h-10 object-cover rounded shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate" title={download.title}>
                      {download.title}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {download.step}
                    </p>
                  </div>
                  <button
                    onClick={() => handleCancelClick(download.id)}
                    className="text-red-400 hover:text-red-300 text-xs px-2 self-start"
                    title="Cancel download"
                  >
                    ✕
                  </button>
                </div>
                <div className="mt-2">
                  <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 transition-all duration-300"
                      style={{ width: `${download.percent}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1 text-right">
                    {Math.round(download.percent)}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : hasProcessingVideos ? (
          <div className="p-4 text-center text-gray-400">
            <p className="text-sm">Connecting to download stream...</p>
            <p className="text-xs mt-1 animate-pulse">●</p>
          </div>
        ) : (
          <div className="p-4 text-center text-gray-400">
            <p className="text-sm">Waiting for downloads...</p>
          </div>
        )
      )}

      <Modal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ isOpen: false, videoId: null })}
        type="confirm"
        title="Cancel Download"
        message="Are you sure you want to cancel this download?"
        onConfirm={handleCancelConfirm}
        confirmText="Yes, Cancel"
        cancelText="No"
      />

      <Modal
        isOpen={errorModal.isOpen}
        onClose={() => setErrorModal({ isOpen: false, message: '' })}
        type="error"
        title="Failed to Cancel"
        message={errorModal.message}
      />
    </div>
  )
}
