import { useState } from 'react'
import { fetchVideoInfo, submitVideo, searchYouTube } from '../api/videos'

function formatFileSize(bytes) {
  if (!bytes) return ''
  const mb = bytes / (1024 * 1024)
  return mb > 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`
}

function formatDuration(seconds) {
  if (!seconds) return ''
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export default function UrlForm({ onSubmit }) {
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [videoInfo, setVideoInfo] = useState(null)
  const [selectedFormat, setSelectedFormat] = useState(null)
  const [searchResults, setSearchResults] = useState(null)

  // Check if input is a YouTube URL
  function isYouTubeUrl(text) {
    const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)/
    return youtubeRegex.test(text.trim())
  }

  async function handleFetchInfo(e) {
    e.preventDefault()
    setError('')
    setVideoInfo(null)
    setSelectedFormat(null)
    setSearchResults(null)
    setLoading(true)

    try {
      const trimmedInput = input.trim()

      if (isYouTubeUrl(trimmedInput)) {
        // Input is a URL - fetch video info directly
        const info = await fetchVideoInfo(trimmedInput)
        setVideoInfo(info)
        // Auto-select best video format if ffmpeg available
        if (info.ffmpeg_available && info.formats.video.length > 0) {
          setSelectedFormat({ type: 'video', itag: info.formats.video[0].itag, label: info.formats.video[0].resolution })
        } else if (info.formats.progressive.length > 0) {
          setSelectedFormat({ type: 'progressive', itag: info.formats.progressive[0].itag, label: info.formats.progressive[0].resolution })
        }
      } else {
        // Input is a search query
        const results = await searchYouTube(trimmedInput)
        if (results.status === 'error') {
          setError(results.message)
        } else if (results.results.length === 0) {
          setError('No videos found for this search')
        } else {
          setSearchResults(results.results)
        }
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleSelectSearchResult(videoUrl) {
    setInput(videoUrl)
    setSearchResults(null)
    setError('')
    setLoading(true)

    try {
      const info = await fetchVideoInfo(videoUrl)
      setVideoInfo(info)
      // Auto-select best video format if ffmpeg available
      if (info.ffmpeg_available && info.formats.video.length > 0) {
        setSelectedFormat({ type: 'video', itag: info.formats.video[0].itag, label: info.formats.video[0].resolution })
      } else if (info.formats.progressive.length > 0) {
        setSelectedFormat({ type: 'progressive', itag: info.formats.progressive[0].itag, label: info.formats.progressive[0].resolution })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleDownload() {
    if (!selectedFormat) return
    setLoading(true)
    setError('')

    try {
      const video = await submitVideo(
        input,
        selectedFormat.type,
        selectedFormat.type === 'video' ? selectedFormat.itag : null,
        selectedFormat.type === 'audio' ? selectedFormat.itag : null,
        videoInfo
      )
      setInput('')
      setVideoInfo(null)
      setSelectedFormat(null)
      onSubmit?.(video)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function handleCancel() {
    setVideoInfo(null)
    setSelectedFormat(null)
    setSearchResults(null)
    setError('')
  }

  // Show search results if we have them
  if (searchResults) {
    return (
      <div className="bg-gray-800 rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-medium">Search Results ({searchResults.length})</h3>
          <button
            onClick={handleCancel}
            className="text-sm text-gray-400 hover:text-white"
          >
            New Search
          </button>
        </div>

        <div className="space-y-2">
          {searchResults.map((result) => (
            <div
              key={result.video_id}
              onClick={() => handleSelectSearchResult(result.url)}
              className="flex gap-3 p-3 bg-gray-700 hover:bg-gray-600 rounded-lg cursor-pointer transition-colors"
            >
              <img
                src={result.thumbnail_url}
                alt={result.title}
                className="w-32 h-18 object-cover rounded flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-sm truncate">{result.title}</h4>
                <p className="text-gray-400 text-xs">{result.author}</p>
                <div className="flex gap-3 text-xs text-gray-400 mt-1">
                  <span>{formatDuration(result.duration)}</span>
                  <span>{(result.views / 1000000).toFixed(1)}M views</span>
                </div>
              </div>
              <div className="flex items-center text-blue-400">
                <span className="text-sm">Select →</span>
              </div>
            </div>
          ))}
        </div>

        {error && <p className="text-red-400 text-sm">{error}</p>}
      </div>
    )
  }

  // Show format selection if we have video info
  if (videoInfo) {
    return (
      <div className="bg-gray-800 rounded-lg p-4 space-y-4">
        {/* Video Preview */}
        <div className="flex gap-4">
          {videoInfo.thumbnail_url && (
            <img
              src={videoInfo.thumbnail_url}
              alt={videoInfo.title}
              className="w-40 h-24 object-cover rounded"
            />
          )}
          <div className="flex-1 min-w-0">
            <h3 className="font-medium truncate">{videoInfo.title}</h3>
            <p className="text-gray-400 text-sm">{videoInfo.author}</p>
            <p className="text-gray-400 text-sm">{formatDuration(videoInfo.duration)}</p>
          </div>
        </div>

        {/* Format Selection */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-gray-300">Select Format:</h4>

          {/* Video formats (HD - needs ffmpeg) */}
          {videoInfo.ffmpeg_available && videoInfo.formats.video.length > 0 && (
            <div>
              <p className="text-xs text-gray-400 mb-1">HD Video (with audio)</p>
              <div className="flex flex-wrap gap-2">
                {videoInfo.formats.video.slice(0, 5).map((f) => (
                  <button
                    key={f.itag}
                    onClick={() => setSelectedFormat({ type: 'video', itag: f.itag, label: f.resolution })}
                    className={`px-3 py-1.5 rounded text-sm ${
                      selectedFormat?.itag === f.itag && selectedFormat?.type === 'video'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 hover:bg-gray-600'
                    }`}
                  >
                    {f.resolution} {formatFileSize(f.filesize)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Progressive formats (no ffmpeg needed) */}
          {videoInfo.formats.progressive.length > 0 && (
            <div>
              <p className="text-xs text-gray-400 mb-1">
                Video {!videoInfo.ffmpeg_available && '(install ffmpeg for HD)'}
              </p>
              <div className="flex flex-wrap gap-2">
                {videoInfo.formats.progressive.map((f) => (
                  <button
                    key={f.itag}
                    onClick={() => setSelectedFormat({ type: 'progressive', itag: f.itag, label: f.resolution })}
                    className={`px-3 py-1.5 rounded text-sm ${
                      selectedFormat?.itag === f.itag && selectedFormat?.type === 'progressive'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 hover:bg-gray-600'
                    }`}
                  >
                    {f.resolution} {formatFileSize(f.filesize)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Audio only */}
          {videoInfo.formats.audio.length > 0 && (
            <div>
              <p className="text-xs text-gray-400 mb-1">Audio Only (MP3)</p>
              <div className="flex flex-wrap gap-2">
                {videoInfo.formats.audio.slice(0, 3).map((f) => (
                  <button
                    key={f.itag}
                    onClick={() => setSelectedFormat({ type: 'audio', itag: f.itag, label: f.abr })}
                    className={`px-3 py-1.5 rounded text-sm ${
                      selectedFormat?.itag === f.itag && selectedFormat?.type === 'audio'
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-700 hover:bg-gray-600'
                    }`}
                  >
                    {f.abr} {formatFileSize(f.filesize)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={handleCancel}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            onClick={handleDownload}
            disabled={!selectedFormat || loading}
            className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg font-medium"
          >
            {loading ? 'Starting...' : `Download ${selectedFormat?.label || ''}`}
          </button>
        </div>

        {error && <p className="text-red-400 text-sm">{error}</p>}
      </div>
    )
  }

  // URL input form
  return (
    <form onSubmit={handleFetchInfo} className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Search YouTube or paste URL..."
          className="flex-1 px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500 text-white placeholder-gray-400"
          disabled={loading}
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
        >
          {loading ? 'Loading...' : isYouTubeUrl(input) ? 'Fetch' : 'Search'}
        </button>
      </div>
      {error && <p className="text-red-400 text-sm">{error}</p>}
    </form>
  )
}
