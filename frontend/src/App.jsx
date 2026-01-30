import { useState } from 'react'
import { BrowserRouter, Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { PlayerProvider } from './contexts/PlayerContext'
import ProtectedRoute from './components/ProtectedRoute'
import PersistentPlayer from './components/PersistentPlayer'
import DownloadsSidebar from './components/DownloadsSidebar'
import Library from './pages/Library'
import Watch from './pages/Watch'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Playlists from './pages/Playlists'
import PlaylistView from './pages/PlaylistView'
import FavoritesPlaylist from './pages/FavoritesPlaylist'
import Profile from './pages/Profile'

function AppHeader() {
  const { user, logout, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login')
    setMobileMenuOpen(false)
  }

  const handleNavClick = () => {
    setMobileMenuOpen(false)
  }

  return (
    <header className="bg-gray-800 shadow-lg">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          <Link to="/" className="text-xl md:text-2xl font-bold hover:text-blue-400 transition-colors">
            VideoTagsPlayer
          </Link>

          {isAuthenticated && (
            <>
              {/* Desktop Navigation */}
              <nav className="hidden md:flex gap-4">
                <Link
                  to="/"
                  className={`px-3 py-2 rounded-lg transition-colors ${
                    location.pathname === '/'
                      ? 'bg-gray-700 text-white'
                      : 'text-gray-300 hover:text-white hover:bg-gray-700'
                  }`}
                >
                  Library
                </Link>
                <Link
                  to="/playlists"
                  className={`px-3 py-2 rounded-lg transition-colors ${
                    location.pathname.startsWith('/playlists')
                      ? 'bg-gray-700 text-white'
                      : 'text-gray-300 hover:text-white hover:bg-gray-700'
                  }`}
                >
                  Playlists
                </Link>
                <Link
                  to="/profile"
                  className={`px-3 py-2 rounded-lg transition-colors ${
                    location.pathname === '/profile'
                      ? 'bg-gray-700 text-white'
                      : 'text-gray-300 hover:text-white hover:bg-gray-700'
                  }`}
                >
                  Profile
                </Link>
              </nav>

              <div className="hidden md:flex items-center gap-4">
                <span className="text-gray-300 text-sm">
                  Welcome, <span className="font-medium">{user?.username}</span>
                </span>
                <button
                  onClick={handleLogout}
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm transition-colors"
                >
                  Logout
                </button>
              </div>

              {/* Mobile Hamburger Button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 text-gray-300 hover:text-white"
                aria-label="Toggle menu"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {mobileMenuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
            </>
          )}
        </div>

        {/* Mobile Menu */}
        {isAuthenticated && mobileMenuOpen && (
          <nav className="md:hidden mt-4 pb-2 space-y-2">
            <Link
              to="/"
              onClick={handleNavClick}
              className={`block px-3 py-2 rounded-lg transition-colors ${
                location.pathname === '/'
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-300 hover:text-white hover:bg-gray-700'
              }`}
            >
              Library
            </Link>
            <Link
              to="/playlists"
              onClick={handleNavClick}
              className={`block px-3 py-2 rounded-lg transition-colors ${
                location.pathname.startsWith('/playlists')
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-300 hover:text-white hover:bg-gray-700'
              }`}
            >
              Playlists
            </Link>
            <Link
              to="/profile"
              onClick={handleNavClick}
              className={`block px-3 py-2 rounded-lg transition-colors ${
                location.pathname === '/profile'
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-300 hover:text-white hover:bg-gray-700'
              }`}
            >
              Profile
            </Link>
            <div className="pt-2 border-t border-gray-700">
              <p className="px-3 py-2 text-gray-400 text-sm">
                {user?.username}
              </p>
              <button
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
              >
                Logout
              </button>
            </div>
          </nav>
        )}
      </div>
    </header>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PlayerProvider>
          <div className="min-h-screen bg-gray-900 text-white">
            <AppHeader />

            {/* Video player - rendered before main content so it's part of page flow in full mode */}
            <ProtectedRoute>
              <PersistentPlayer />
            </ProtectedRoute>

            <main className="container mx-auto p-4 pb-24">
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <Library />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/watch/:id"
                  element={
                    <ProtectedRoute>
                      <Watch />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/playlists"
                  element={
                    <ProtectedRoute>
                      <Playlists />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/playlists/favorites"
                  element={
                    <ProtectedRoute>
                      <FavoritesPlaylist />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/playlists/:id"
                  element={
                    <ProtectedRoute>
                      <PlaylistView />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <Profile />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </main>

            {/* Downloads sidebar */}
            <ProtectedRoute>
              <DownloadsSidebar />
            </ProtectedRoute>
          </div>
        </PlayerProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
