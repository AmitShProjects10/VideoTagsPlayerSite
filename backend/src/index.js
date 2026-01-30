import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import { initDatabase } from './db.js'
import videosRouter from './routes/videos.js'
import authRouter from './routes/auth.js'
import tagsRouter from './routes/tags.js'
import playlistsRouter from './routes/playlists.js'
import favoritesRouter from './routes/favorites.js'
import historyRouter from './routes/history.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = process.env.PORT || 3001

app.use(cors())
app.use(express.json())

// Initialize database
initDatabase()

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// API routes
app.use('/api/auth', authRouter)
app.use('/api/videos', videosRouter)
app.use('/api/tags', tagsRouter)
app.use('/api/playlists', playlistsRouter)
app.use('/api/favorites', favoritesRouter)
app.use('/api/history', historyRouter)

// Serve video files with proper headers for mobile streaming
app.use('/storage', express.static(path.join(__dirname, '..', 'storage'), {
  setHeaders: (res, filePath) => {
    // Enable byte-range requests for video streaming
    res.set('Accept-Ranges', 'bytes')

    // Set proper MIME types
    if (filePath.endsWith('.mp4')) {
      res.set('Content-Type', 'video/mp4')
    } else if (filePath.endsWith('.mp3')) {
      res.set('Content-Type', 'audio/mpeg')
    } else if (filePath.endsWith('.m4a')) {
      res.set('Content-Type', 'audio/mp4')
    }
  }
}))

// Listen on all interfaces for network access
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`)
  console.log(`Network access: http://0.0.0.0:${PORT}`)
})
