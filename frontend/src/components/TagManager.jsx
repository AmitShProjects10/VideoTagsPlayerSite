import { useState, useEffect, useRef } from 'react'
import { getVideoTags, addTagToVideo, removeTag, getTags } from '../api/tags'
import { getTagColor } from '../utils/tagColors'
import Modal from './Modal'

export default function TagManager({ videoId }) {
  const [tags, setTags] = useState([])
  const [allTags, setAllTags] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [showInput, setShowInput] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const [loading, setLoading] = useState(false)
  const [openUpward, setOpenUpward] = useState(false)
  const [errorModal, setErrorModal] = useState({ isOpen: false, message: '' })
  const inputRef = useRef(null)

  useEffect(() => {
    loadTags()
    loadAllTags()
  }, [videoId])

  useEffect(() => {
    if (showInput && inputRef.current) {
      inputRef.current.focus()
      // Show all available tags when input is opened
      updateSuggestions('')
      // Check dropdown position
      checkDropdownPosition()
    }
  }, [showInput, allTags, tags])

  function checkDropdownPosition() {
    if (!inputRef.current) return

    const rect = inputRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom

    // If less than 200px below, show above
    setOpenUpward(spaceBelow < 200)
  }

  async function loadTags() {
    try {
      const data = await getVideoTags(videoId)
      setTags(data)
    } catch (err) {
      console.error('Failed to load tags:', err)
    }
  }

  async function loadAllTags() {
    try {
      const data = await getTags()
      setAllTags(data)
    } catch (err) {
      console.error('Failed to load all tags:', err)
    }
  }

  function updateSuggestions(value) {
    // Get tags that aren't already applied to this video
    const availableTags = allTags.filter(tag =>
      !tags.some(t => t.tag_name === tag)
    )

    if (value.trim()) {
      // Filter by search term
      const filtered = availableTags.filter(tag =>
        tag.toLowerCase().includes(value.toLowerCase())
      )
      setSuggestions(filtered)
    } else {
      // Show all available tags when no search term
      setSuggestions(availableTags)
    }
  }

  function handleInputChange(value) {
    setInputValue(value)
    updateSuggestions(value)
  }

  async function handleAddTag(tagName) {
    if (!tagName.trim()) return

    setLoading(true)
    try {
      await addTagToVideo(videoId, tagName.trim())
      await loadTags()
      await loadAllTags()
      setInputValue('')
      setSuggestions([])
      setShowInput(false)
      // Notify other components that tags were updated
      window.dispatchEvent(new Event('tagsUpdated'))
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to add tag' })
    } finally {
      setLoading(false)
    }
  }

  async function handleRemoveTag(tagId) {
    try {
      await removeTag(tagId)
      await loadTags()
      // Notify other components that tags were updated
      window.dispatchEvent(new Event('tagsUpdated'))
    } catch (err) {
      setErrorModal({ isOpen: true, message: err.message || 'Failed to remove tag' })
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && inputValue.trim()) {
      handleAddTag(inputValue)
    } else if (e.key === 'Escape') {
      setInputValue('')
      setSuggestions([])
      setShowInput(false)
    }
  }

  return (
    <div className="flex flex-wrap gap-2 items-center" onClick={(e) => e.stopPropagation()}>
      {/* Add tag button/input - always first */}
      {showInput ? (
        <div className="relative" style={{ zIndex: 9999 }}>
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              setTimeout(() => {
                setShowInput(false)
                setInputValue('')
                setSuggestions([])
              }, 200)
            }}
            onClick={(e) => e.stopPropagation()}
            placeholder="Add tag..."
            disabled={loading}
            className="px-2 py-1 text-xs bg-gray-700 border border-gray-600 rounded text-white focus:outline-none focus:border-blue-500 w-32"
          />
          {suggestions.length > 0 && inputRef.current && (
            <div
              className="fixed bg-gray-800 border border-gray-600 rounded shadow-lg w-48 max-h-48 overflow-y-auto"
              style={{
                [openUpward ? 'bottom' : 'top']: openUpward
                  ? window.innerHeight - inputRef.current.getBoundingClientRect().top + 4 + 'px'
                  : inputRef.current.getBoundingClientRect().bottom + 4 + 'px',
                left: inputRef.current.getBoundingClientRect().left + 'px',
                zIndex: 9999
              }}
            >
              <div className="px-3 py-1.5 text-xs text-gray-400 border-b border-gray-700 sticky top-0 bg-gray-800">
                {inputValue ? 'Matching tags' : 'Your tags'} ({suggestions.length})
              </div>
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleAddTag(suggestion)
                  }}
                  className="block w-full text-left px-3 py-2 text-sm hover:bg-blue-600 hover:text-white text-gray-300 transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
          {suggestions.length === 0 && inputValue.trim() && inputRef.current && (
            <div
              className="fixed bg-gray-800 border border-gray-600 rounded shadow-lg w-48"
              style={{
                [openUpward ? 'bottom' : 'top']: openUpward
                  ? window.innerHeight - inputRef.current.getBoundingClientRect().top + 4 + 'px'
                  : inputRef.current.getBoundingClientRect().bottom + 4 + 'px',
                left: inputRef.current.getBoundingClientRect().left + 'px',
                zIndex: 9999
              }}
            >
              <div className="px-3 py-2 text-sm text-gray-400">
                Press Enter to create "{inputValue}"
              </div>
            </div>
          )}
        </div>
      ) : (
        <button
          onClick={(e) => {
            e.stopPropagation()
            setShowInput(true)
          }}
          className="px-2 py-1 text-xs bg-gray-700 hover:bg-gray-600 text-gray-300 rounded border border-gray-600"
          title="Add tag"
        >
          + Tag
        </button>
      )}

      {/* Existing tags after the button */}
      {tags.map((tag) => {
        const color = getTagColor(tag.tag_name)
        return (
          <span
            key={tag.id}
            className={`inline-flex items-center gap-1 px-2 py-1 ${color.bg} ${color.text} text-xs rounded-full`}
          >
            {tag.tag_name}
            <button
              onClick={(e) => {
                e.stopPropagation()
                handleRemoveTag(tag.id)
              }}
              className="hover:text-red-300 ml-1"
              title="Remove tag"
            >
              ✕
            </button>
          </span>
        )
      })}

      <Modal
        isOpen={errorModal.isOpen}
        onClose={() => setErrorModal({ isOpen: false, message: '' })}
        type="error"
        title="Error"
        message={errorModal.message}
      />
    </div>
  )
}
