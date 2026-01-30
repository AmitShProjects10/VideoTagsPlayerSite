import { useState } from 'react'
import { bulkUploadVideos } from '../api/videos'
import Modal from './Modal'

export default function BulkUpload({ onUploadComplete }) {
  const [showModal, setShowModal] = useState(false)
  const [urlText, setUrlText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [resultModal, setResultModal] = useState({ isOpen: false, type: 'info', title: '', message: '' })

  async function handleUpload() {
    if (!urlText.trim()) return

    const urls = urlText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)

    if (urls.length === 0) {
      setResultModal({
        isOpen: true,
        type: 'warning',
        title: 'No URLs',
        message: 'Please enter at least one URL'
      })
      return
    }

    setUploading(true)

    try {
      const response = await bulkUploadVideos(urls)

      // Show success message
      const successCount = response.results.success.length
      const duplicateCount = response.results.duplicates.length
      const failedCount = response.results.failed.length

      let message = `${successCount} video${successCount !== 1 ? 's' : ''} queued for download`
      if (duplicateCount > 0) message += `\n${duplicateCount} duplicate${duplicateCount !== 1 ? 's' : ''} skipped`
      if (failedCount > 0) message += `\n${failedCount} failed`

      setResultModal({
        isOpen: true,
        type: 'success',
        title: 'Upload Started',
        message
      })

      // Reset and close modal
      setUrlText('')
      setShowModal(false)

      // Notify parent to refresh video list
      if (onUploadComplete) {
        onUploadComplete()
      }
    } catch (err) {
      setResultModal({
        isOpen: true,
        type: 'error',
        title: 'Upload Failed',
        message: err.message
      })
    } finally {
      setUploading(false)
    }
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      setUrlText(event.target.result || '')
    }
    reader.readAsText(file)
  }

  return (
    <>
      <button
        onClick={() => setShowModal(true)}
        className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg text-sm font-medium transition-colors"
      >
        📦 Bulk Upload
      </button>

      {showModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Bulk Upload Videos</h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-white text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">
                  Upload a text file with URLs (one per line)
                </label>
                <input
                  type="file"
                  accept=".txt"
                  onChange={handleFileUpload}
                  className="w-full px-3 py-2 bg-gray-700 rounded-lg text-sm"
                />
              </div>

              <div className="text-center text-gray-500">OR</div>

              <div>
                <label className="block text-sm text-gray-400 mb-2">
                  Paste URLs (one per line)
                </label>
                <textarea
                  value={urlText}
                  onChange={(e) => setUrlText(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  rows={10}
                  className="w-full px-3 py-2 bg-gray-700 rounded-lg text-sm font-mono resize-none"
                />
              </div>

              <div className="bg-gray-700 p-3 rounded-lg text-sm">
                <p className="text-gray-300 mb-1">
                  <strong>Note:</strong> Videos will be downloaded at the best available quality without requiring conversion (typically 720p). Higher resolutions (1440p+, 4K) will use ffmpeg if available.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={handleUpload}
                  disabled={uploading || !urlText.trim()}
                  className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
                >
                  {uploading ? 'Uploading...' : 'Start Upload'}
                </button>
                <button
                  onClick={() => {
                    setShowModal(false)
                    setUrlText('')
                  }}
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal
        isOpen={resultModal.isOpen}
        onClose={() => setResultModal({ ...resultModal, isOpen: false })}
        type={resultModal.type}
        title={resultModal.title}
        message={resultModal.message}
      />
    </>
  )
}
