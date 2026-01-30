import { useState, useEffect } from 'react'
import { fetchVideos } from '../api/videos'
import { getTags, getVideoTags } from '../api/tags'
import { useAuth } from '../contexts/AuthContext'
import UrlForm from '../components/UrlForm'
import VideoCard from '../components/VideoCard'
import SearchBar from '../components/SearchBar'
import SortFilterBar from '../components/SortFilterBar'
import BulkUpload from '../components/BulkUpload'

export default function Library() {
  const { user } = useAuth()
  const [videos, setVideos] = useState([])
  const [loading, setLoading] = useState(true)
  const [serverError, setServerError] = useState(false)
  const [allTags, setAllTags] = useState([])
  const [videoTags, setVideoTags] = useState({}) // Map of videoId -> tags
  const isAdmin = user?.isAdmin || false

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('date_desc')
  const [formatFilter, setFormatFilter] = useState('all')
  const [resolutionFilter, setResolutionFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState('all')

  // Display mode state (images, grid, list)
  const [displayMode, setDisplayMode] = useState(() => {
    return localStorage.getItem('libraryDisplayMode') || 'images'
  })

  useEffect(() => {
    localStorage.setItem('libraryDisplayMode', displayMode)
  }, [displayMode])

  async function loadVideos() {
    try {
      const data = await fetchVideos()
      setVideos(data)
      setServerError(false)
    } catch (err) {
      console.error('Failed to load videos:', err)
      setServerError(true)
    } finally {
      setLoading(false)
    }
  }

  async function loadTags() {
    try {
      const tags = await getTags()
      setAllTags(tags)
    } catch (err) {
      console.error('Failed to load tags:', err)
    }
  }

  useEffect(() => {
    loadVideos()
    loadTags()

    // Reload tags when they're updated
    const handleTagsUpdated = () => {
      loadTags()
    }
    window.addEventListener('tagsUpdated', handleTagsUpdated)

    const interval = setInterval(() => {
      loadVideos()
      loadTags()
    }, 5000)

    return () => {
      clearInterval(interval)
      window.removeEventListener('tagsUpdated', handleTagsUpdated)
    }
  }, [])

  useEffect(() => {
    async function loadVideoTagsForAll() {
      if (videos.length === 0) return

      try {
        const tagPromises = videos.map(async (video) => {
          if (video.status === 'completed') {
            const tags = await getVideoTags(video.id)
            return { videoId: video.id, tags }
          }
          return null
        })
        const results = await Promise.all(tagPromises)
        const tagsMap = {}
        results.forEach((result) => {
          if (result) {
            tagsMap[result.videoId] = result.tags
          }
        })
        setVideoTags(tagsMap)
      } catch (err) {
        console.error('Failed to load video tags:', err)
      }
    }

    loadVideoTagsForAll()
  }, [videos])

  function handleVideoSubmit(video) {
    setVideos((prev) => [video, ...prev])
  }

  function handleVideoDelete(id) {
    setVideos((prev) => prev.filter((v) => v.id !== id))
  }

  // Filter videos by status
  const completedVideos = videos.filter(v => v.status === 'completed')
  const failedVideos = videos.filter(v => v.status === 'failed')

  // Apply search filter
  let filteredVideos = completedVideos.filter(video => {
    const matchesSearch = !searchQuery ||
      video.title?.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesFormat = formatFilter === 'all' ||
      video.format_type === formatFilter

    const matchesResolution = resolutionFilter === 'all' ||
      video.resolution?.includes(resolutionFilter)

    const matchesTag = tagFilter === 'all' ||
      (videoTags[video.id] && videoTags[video.id].some(tag => tag.tag_name === tagFilter))

    return matchesSearch && matchesFormat && matchesResolution && matchesTag
  })

  // Apply sorting
  filteredVideos.sort((a, b) => {
    switch (sortBy) {
      case 'date_desc':
        return new Date(b.created_at) - new Date(a.created_at)
      case 'date_asc':
        return new Date(a.created_at) - new Date(b.created_at)
      case 'title_asc':
        return (a.title || '').localeCompare(b.title || '')
      case 'title_desc':
        return (b.title || '').localeCompare(a.title || '')
      case 'duration_desc':
        return (b.duration_seconds || 0) - (a.duration_seconds || 0)
      case 'duration_asc':
        return (a.duration_seconds || 0) - (b.duration_seconds || 0)
      default:
        return 0
    }
  })

  const hasActiveFilters = searchQuery || formatFilter !== 'all' || resolutionFilter !== 'all' || tagFilter !== 'all'

  return (
    <div className="space-y-6">
      {/* Server Error Banner */}
      {serverError && (
        <div className="bg-red-900 border border-red-700 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl">⚠</span>
            <div className="flex-1">
              <h3 className="font-semibold text-red-100">Backend Server Offline</h3>
              <p className="text-red-200 text-sm mt-1">
                Cannot connect to the backend server. Please make sure it's running:
              </p>
              <code className="block bg-black/30 rounded px-2 py-1 mt-2 text-xs text-red-100">
                cd backend && npm run dev
              </code>
              <p className="text-red-300 text-xs mt-2">
                Retrying automatically every 5 seconds...
              </p>
            </div>
          </div>
        </div>
      )}

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-semibold">Add Video</h2>
          {isAdmin && (
            <BulkUpload onUploadComplete={loadVideos} />
          )}
        </div>
        <UrlForm onSubmit={handleVideoSubmit} />
      </section>

      <section>
        <div className="flex flex-col gap-3 mb-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">
              Library {filteredVideos.length > 0 && `(${filteredVideos.length})`}
            </h2>

            {/* Display Mode Selector */}
            <div className="flex items-center gap-1 bg-gray-800 rounded-lg p-1">
              <button
                onClick={() => setDisplayMode('images')}
                className={`p-2 rounded transition-colors ${
                  displayMode === 'images'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-400 hover:text-white hover:bg-gray-700'
                }`}
                title="Images View"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="3" y="3" width="7" height="7" strokeWidth="2" />
                  <rect x="14" y="3" width="7" height="7" strokeWidth="2" />
                  <rect x="3" y="14" width="7" height="7" strokeWidth="2" />
                  <rect x="14" y="14" width="7" height="7" strokeWidth="2" />
                </svg>
              </button>
              <button
                onClick={() => setDisplayMode('grid')}
                className={`p-2 rounded transition-colors ${
                  displayMode === 'grid'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-400 hover:text-white hover:bg-gray-700'
                }`}
                title="Grid View"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="3" y="3" width="5" height="5" strokeWidth="2" />
                  <rect x="10" y="3" width="5" height="5" strokeWidth="2" />
                  <rect x="17" y="3" width="5" height="5" strokeWidth="2" />
                  <rect x="3" y="10" width="5" height="5" strokeWidth="2" />
                  <rect x="10" y="10" width="5" height="5" strokeWidth="2" />
                  <rect x="17" y="10" width="5" height="5" strokeWidth="2" />
                  <rect x="3" y="17" width="5" height="5" strokeWidth="2" />
                  <rect x="10" y="17" width="5" height="5" strokeWidth="2" />
                  <rect x="17" y="17" width="5" height="5" strokeWidth="2" />
                </svg>
              </button>
              <button
                onClick={() => setDisplayMode('list')}
                className={`p-2 rounded transition-colors ${
                  displayMode === 'list'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-400 hover:text-white hover:bg-gray-700'
                }`}
                title="List View"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <line x1="4" y1="6" x2="20" y2="6" strokeWidth="2" />
                  <line x1="4" y1="12" x2="20" y2="12" strokeWidth="2" />
                  <line x1="4" y1="18" x2="20" y2="18" strokeWidth="2" />
                </svg>
              </button>
            </div>
          </div>

          {/* Search & Filter Controls */}
          {completedVideos.length > 0 && (
            <div className="space-y-3">
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search by title..."
              />
              <SortFilterBar
                sortBy={sortBy}
                onSortChange={setSortBy}
                formatFilter={formatFilter}
                onFormatFilterChange={setFormatFilter}
                resolutionFilter={resolutionFilter}
                onResolutionFilterChange={setResolutionFilter}
                tagFilter={tagFilter}
                onTagFilterChange={setTagFilter}
                allTags={allTags}
              />
            </div>
          )}
        </div>

        {loading ? (
          <p className="text-gray-400">Loading...</p>
        ) : completedVideos.length === 0 && failedVideos.length === 0 ? (
          <p className="text-gray-400">
            {serverError ? 'Waiting for server connection...' : 'No videos yet. Add one above!'}
          </p>
        ) : (
          <div className="space-y-6">
            {filteredVideos.length > 0 ? (
              <div className={
                displayMode === 'list'
                  ? 'space-y-2'
                  : displayMode === 'grid'
                  ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'
              }>
                {filteredVideos.map((video, index) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    onDelete={handleVideoDelete}
                    displayMode={displayMode}
                    allVideos={filteredVideos}
                    videoIndex={index}
                  />
                ))}
              </div>
            ) : hasActiveFilters ? (
              <div className="text-center py-12">
                <p className="text-gray-400 text-lg mb-2">No videos match your filters</p>
                <button
                  onClick={() => {
                    setSearchQuery('')
                    setFormatFilter('all')
                    setResolutionFilter('all')
                    setTagFilter('all')
                  }}
                  className="text-blue-400 hover:text-blue-300 text-sm"
                >
                  Clear all filters
                </button>
              </div>
            ) : null}

            {failedVideos.length > 0 && (
              <div>
                <h3 className="text-lg font-medium text-red-400 mb-2">Failed Downloads</h3>
                <div className={
                  displayMode === 'list'
                    ? 'space-y-2'
                    : displayMode === 'grid'
                    ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3'
                    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'
                }>
                  {failedVideos.map((video) => (
                    <VideoCard key={video.id} video={video} onDelete={handleVideoDelete} displayMode={displayMode} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
