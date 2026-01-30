// Generate consistent color for a tag based on its name
export function getTagColor(tagName) {
  // Hash function to generate a number from string
  let hash = 0
  for (let i = 0; i < tagName.length; i++) {
    hash = tagName.charCodeAt(i) + ((hash << 5) - hash)
  }

  // Define color palette with good contrast on dark backgrounds
  const colors = [
    { bg: 'bg-blue-600', text: 'text-white', hover: 'hover:bg-blue-700' },
    { bg: 'bg-purple-600', text: 'text-white', hover: 'hover:bg-purple-700' },
    { bg: 'bg-pink-600', text: 'text-white', hover: 'hover:bg-pink-700' },
    { bg: 'bg-red-600', text: 'text-white', hover: 'hover:bg-red-700' },
    { bg: 'bg-orange-600', text: 'text-white', hover: 'hover:bg-orange-700' },
    { bg: 'bg-yellow-600', text: 'text-white', hover: 'hover:bg-yellow-700' },
    { bg: 'bg-green-600', text: 'text-white', hover: 'hover:bg-green-700' },
    { bg: 'bg-teal-600', text: 'text-white', hover: 'hover:bg-teal-700' },
    { bg: 'bg-cyan-600', text: 'text-white', hover: 'hover:bg-cyan-700' },
    { bg: 'bg-indigo-600', text: 'text-white', hover: 'hover:bg-indigo-700' },
  ]

  // Use hash to select color consistently
  const index = Math.abs(hash) % colors.length
  return colors[index]
}
