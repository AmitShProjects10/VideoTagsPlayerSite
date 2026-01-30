export default function SortFilterBar({
  sortBy,
  onSortChange,
  formatFilter,
  onFormatFilterChange,
  resolutionFilter,
  onResolutionFilterChange,
  tagFilter,
  onTagFilterChange,
  allTags
}) {
  const sortOptions = [
    { value: 'date_desc', label: 'Newest First' },
    { value: 'date_asc', label: 'Oldest First' },
    { value: 'title_asc', label: 'Title (A-Z)' },
    { value: 'title_desc', label: 'Title (Z-A)' },
    { value: 'duration_desc', label: 'Longest First' },
    { value: 'duration_asc', label: 'Shortest First' },
  ]

  const formatOptions = [
    { value: 'all', label: 'All Formats' },
    { value: 'video', label: 'Video Only' },
    { value: 'audio', label: 'Audio Only' },
    { value: 'progressive', label: 'Progressive' },
  ]

  const resolutionOptions = [
    { value: 'all', label: 'All Resolutions' },
    { value: '2160p', label: '4K (2160p)' },
    { value: '1440p', label: '1440p' },
    { value: '1080p', label: '1080p' },
    { value: '720p', label: '720p' },
    { value: '480p', label: '480p' },
    { value: '360p', label: '360p' },
    { value: 'audio', label: 'Audio' },
  ]

  return (
    <div className="flex flex-wrap gap-3 items-center">
      {/* Sort */}
      <div className="flex items-center gap-2">
        <label className="text-sm text-gray-400">Sort:</label>
        <select
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value)}
          className="px-3 py-1.5 bg-gray-700 border border-gray-600 rounded-lg text-sm focus:outline-none focus:border-blue-500 text-white"
        >
          {sortOptions.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Format Filter */}
      <div className="flex items-center gap-2">
        <label className="text-sm text-gray-400">Format:</label>
        <select
          value={formatFilter}
          onChange={(e) => onFormatFilterChange(e.target.value)}
          className="px-3 py-1.5 bg-gray-700 border border-gray-600 rounded-lg text-sm focus:outline-none focus:border-blue-500 text-white"
        >
          {formatOptions.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Resolution Filter */}
      <div className="flex items-center gap-2">
        <label className="text-sm text-gray-400">Resolution:</label>
        <select
          value={resolutionFilter}
          onChange={(e) => onResolutionFilterChange(e.target.value)}
          className="px-3 py-1.5 bg-gray-700 border border-gray-600 rounded-lg text-sm focus:outline-none focus:border-blue-500 text-white"
        >
          {resolutionOptions.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Tag Filter */}
      <div className="flex items-center gap-2">
        <label className="text-sm text-gray-400">Tag:</label>
        <select
          value={tagFilter}
          onChange={(e) => onTagFilterChange(e.target.value)}
          className="px-3 py-1.5 bg-gray-700 border border-gray-600 rounded-lg text-sm focus:outline-none focus:border-blue-500 text-white"
        >
          <option value="all">All Tags</option>
          {allTags.map((tag) => (
            <option key={tag} value={tag}>
              {tag}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
