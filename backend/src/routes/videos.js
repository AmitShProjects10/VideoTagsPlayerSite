import { Router } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { spawn } from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { getDb } from '../db.js'
import { processVideo, getAllProgress, cancelDownload } from '../processor.js'
import { authMiddleware, requireAdmin } from '../auth.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const storagePath = path.join(__dirname, '..', '..', 'storage')
const infoScript = path.join(__dirname, '..', '..', '..', 'processing', 'info.py')
const searchScript = path.join(__dirname, '..', '..', '..', 'processing', 'search.py')
const searchApiScript = path.join(__dirname, '..', '..', '..', 'processing', 'search_api.py')

const router = Router()

// Helper function to fetch video info synchronously
function fetchVideoInfoSync(url) {
  return new Promise((resolve, reject) => {
    const pythonProcess = spawn('python', [infoScript, url])

    let stdout = ''
    let stderr = ''

    pythonProcess.stdout.on('data', (data) => {
      stdout += data.toString()
    })

    pythonProcess.stderr.on('data', (data) => {
      stderr += data.toString()
    })

    pythonProcess.on('close', (code) => {
      if (code === 0) {
        try {
          const info = JSON.parse(stdout)
          resolve(info)
        } catch (e) {
          reject(new Error('Failed to parse video info'))
        }
      } else {
        reject(new Error(stderr || 'Failed to fetch video info'))
      }
    })
  })
}

// GET /api/videos/progress - SSE endpoint for download progress
router.get('/progress', authMiddleware, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')

  // Send progress updates every 500ms
  const intervalId = setInterval(() => {
    const progress = getAllProgress()
    res.write(`data: ${JSON.stringify(progress)}\n\n`)
  }, 500)

  // Clean up on client disconnect
  req.on('close', () => {
    clearInterval(intervalId)
  })
})

// GET /api/videos - List all videos
router.get('/', authMiddleware, (req, res) => {
  const db = getDb()
  const videos = db.prepare(`
    SELECT * FROM videos
    ORDER BY created_at DESC
  `).all()
  res.json(videos)
})

// POST /api/videos/info - Fetch video info without downloading
router.post('/info', authMiddleware, (req, res) => {
  const { url } = req.body

  if (!url) {
    return res.status(400).json({ error: 'URL is required' })
  }

  const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)[\w-]+/
  if (!youtubeRegex.test(url)) {
    return res.status(400).json({ error: 'Invalid YouTube URL' })
  }

  const pythonProcess = spawn('python', [infoScript, url])

  let stdout = ''
  let stderr = ''

  pythonProcess.stdout.on('data', (data) => {
    stdout += data.toString()
  })

  pythonProcess.stderr.on('data', (data) => {
    stderr += data.toString()
  })

  pythonProcess.on('close', (code) => {
    if (code === 0) {
      try {
        const info = JSON.parse(stdout)
        res.json(info)
      } catch (e) {
        res.status(500).json({ error: 'Failed to parse video info' })
      }
    } else {
      res.status(500).json({ error: stderr || 'Failed to fetch video info' })
    }
  })
})

// POST /api/videos/search - Search YouTube videos by query
router.post('/search', authMiddleware, (req, res) => {
  const { query } = req.body

  if (!query || typeof query !== 'string' || query.trim().length === 0) {
    return res.status(400).json({ error: 'Search query is required' })
  }

  const trimmedQuery = query.trim()

  // Check if query contains non-ASCII characters
  const hasNonAscii = /[^\x00-\x7F]/.test(trimmedQuery)

  // Use YouTube Data API v3 for non-ASCII queries, pytubefix for ASCII queries
  const useYouTubeApi = hasNonAscii

  let pythonProcess
  let stdinData

  if (useYouTubeApi) {
    // Use YouTube Data API v3 (requires API key)
    const apiKey = process.env.YOUTUBE_API_KEY

    if (!apiKey) {
      return res.status(500).json({
        error: 'YouTube API key not configured. Non-ASCII search requires YouTube Data API v3.',
      })
    }

    pythonProcess = spawn('python', [searchApiScript], {
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    })
    // Pass API key and query via stdin (format: API_KEY\nQUERY)
    stdinData = `${apiKey}\n${trimmedQuery}`
  } else {
    // Use pytubefix (free, no API key needed)
    pythonProcess = spawn('python', [searchScript], {
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    })
    stdinData = trimmedQuery
  }

  let stdout = ''
  let stderr = ''

  pythonProcess.stdout.on('data', (data) => {
    stdout += data.toString('utf8')
  })

  pythonProcess.stderr.on('data', (data) => {
    stderr += data.toString('utf8')
  })

  pythonProcess.on('close', (code) => {
    if (code === 0) {
      try {
        if (!stdout || stdout.trim().length === 0) {
          console.error('Python script returned empty output')
          console.error('stderr:', stderr)
          return res.status(500).json({ error: 'Search returned no data. Check server logs.' })
        }
        const searchResults = JSON.parse(stdout)
        res.json(searchResults)
      } catch (e) {
        console.error('Failed to parse JSON:', e.message)
        console.error('stdout:', stdout)
        console.error('stderr:', stderr)
        res.status(500).json({ error: `Failed to parse search results: ${e.message}` })
      }
    } else {
      console.error('Python process exited with code:', code)
      console.error('stderr:', stderr)
      res.status(500).json({ error: stderr || 'Failed to search YouTube' })
    }
  })

  // Write data to stdin with UTF-8 encoding and close the stream
  pythonProcess.stdin.write(stdinData, 'utf8')
  pythonProcess.stdin.end()
})

// GET /api/videos/:id - Get single video
router.get('/:id', authMiddleware, (req, res) => {
  const db = getDb()
  const video = db.prepare('SELECT * FROM videos WHERE id = ?').get(req.params.id)

  if (!video) {
    return res.status(404).json({ error: 'Video not found' })
  }

  res.json(video)
})

// POST /api/videos/bulk - Bulk upload videos from URLs (admin only)
router.post('/bulk', authMiddleware, requireAdmin, async (req, res) => {
  const { urls } = req.body

  if (!urls || !Array.isArray(urls) || urls.length === 0) {
    return res.status(400).json({ error: 'URLs array is required' })
  }

  const db = getDb()
  const results = {
    success: [],
    failed: [],
    duplicates: []
  }

  const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)[\w-]+/

  // Process each URL
  for (const url of urls) {
    const trimmedUrl = url.trim()

    if (!trimmedUrl) continue

    // Validate YouTube URL
    if (!youtubeRegex.test(trimmedUrl)) {
      results.failed.push({ url: trimmedUrl, reason: 'Invalid YouTube URL' })
      continue
    }

    // Check for duplicate
    const existing = db.prepare('SELECT * FROM videos WHERE source_url = ?').get(trimmedUrl)
    if (existing) {
      results.duplicates.push({ url: trimmedUrl, video: existing })
      continue
    }

    // Fetch video info first to get metadata and determine best format
    try {
      const videoInfo = await fetchVideoInfoSync(trimmedUrl)
      const id = uuidv4()

      // Strategy: Get best quality available without requiring ffmpeg unless necessary
      let formatType = 'progressive'
      let videoItag = null
      let audioItag = null

      // Get highest progressive resolution available (typically up to 720p, sometimes 1080p)
      const progressiveFormats = videoInfo.formats?.progressive || []
      const highestProgressive = progressiveFormats[0] // Already sorted highest first

      // Get highest adaptive video resolution available
      const adaptiveFormats = videoInfo.formats?.video || []
      const highestAdaptive = adaptiveFormats[0]

      if (!highestProgressive && !highestAdaptive) {
        throw new Error('No video formats available')
      }

      // Compare resolutions to decide which format to use
      const progressiveRes = highestProgressive ? parseInt(highestProgressive.resolution?.replace('p', '') || '0') : 0
      const adaptiveRes = highestAdaptive ? parseInt(highestAdaptive.resolution?.replace('p', '') || '0') : 0

      // Decision logic:
      // 1. If progressive has 720p or higher, use it (fast, no ffmpeg)
      // 2. If adaptive is significantly better (1080p+ when progressive is only 360p/480p), use adaptive
      // 3. If ffmpeg not available, always use progressive
      if (progressiveRes >= 720) {
        // Progressive has good quality (720p+), use it for speed
        formatType = 'progressive'
      } else if (adaptiveRes >= 1080 && videoInfo.ffmpeg_available) {
        // Adaptive has much better quality (1080p+) and ffmpeg is available
        formatType = 'video'
        videoItag = highestAdaptive.itag
        const bestAudio = videoInfo.formats?.audio?.[0]
        audioItag = bestAudio?.itag
      } else if (progressiveRes > 0) {
        // Use whatever progressive is available
        formatType = 'progressive'
      } else {
        // Fall back to adaptive even without ffmpeg (will fail gracefully)
        formatType = 'video'
        videoItag = highestAdaptive.itag
        const bestAudio = videoInfo.formats?.audio?.[0]
        audioItag = bestAudio?.itag
      }

      // Insert video with metadata
      db.prepare(`
        INSERT INTO videos (id, source_url, format_type, title, thumbnail_url, duration_seconds, status)
        VALUES (?, ?, ?, ?, ?, ?, 'pending')
      `).run(id, trimmedUrl, formatType, videoInfo.title, videoInfo.thumbnail_url, videoInfo.duration)

      // Start background processing
      processVideo(id, trimmedUrl, formatType, videoItag, audioItag)

      results.success.push({ url: trimmedUrl, id, title: videoInfo.title })
    } catch (err) {
      results.failed.push({ url: trimmedUrl, reason: err.message || 'Failed to fetch video info' })
    }
  }

  res.status(201).json({
    message: `Bulk upload started: ${results.success.length} videos queued`,
    results
  })
})

// POST /api/videos - Submit video for download
router.post('/', authMiddleware, (req, res) => {
  const { url, formatType, videoItag, audioItag, title, thumbnail_url, duration_seconds } = req.body

  if (!url) {
    return res.status(400).json({ error: 'URL is required' })
  }

  const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)[\w-]+/
  if (!youtubeRegex.test(url)) {
    return res.status(400).json({ error: 'Invalid YouTube URL' })
  }

  const db = getDb()

  // Check for duplicate
  const existing = db.prepare('SELECT * FROM videos WHERE source_url = ?').get(url)
  if (existing) {
    return res.status(409).json({ error: 'Video already exists', video: existing })
  }

  const id = uuidv4()
  const format = formatType || 'progressive'

  // Store video info from frontend (so it's available immediately for progress display)
  db.prepare(`
    INSERT INTO videos (id, source_url, format_type, title, thumbnail_url, duration_seconds, status)
    VALUES (?, ?, ?, ?, ?, ?, 'pending')
  `).run(id, url, format, title || null, thumbnail_url || null, duration_seconds || null)

  const video = db.prepare('SELECT * FROM videos WHERE id = ?').get(id)

  // Start background processing with format options
  processVideo(id, url, format, videoItag, audioItag)

  res.status(201).json(video)
})

// POST /api/videos/:id/cancel - Cancel an active download
router.post('/:id/cancel', authMiddleware, (req, res) => {
  const videoId = req.params.id
  const db = getDb()

  const video = db.prepare('SELECT * FROM videos WHERE id = ?').get(videoId)

  if (!video) {
    return res.status(404).json({ error: 'Video not found' })
  }

  if (video.status === 'completed') {
    return res.status(400).json({ error: 'Cannot cancel completed download' })
  }

  try {
    cancelDownload(videoId)
    res.json({ message: 'Download cancelled successfully' })
  } catch (err) {
    console.error('Cancel error:', err)
    res.status(500).json({ error: 'Failed to cancel download' })
  }
})

// DELETE /api/videos/:id - Delete a video (admin only)
router.delete('/:id', authMiddleware, requireAdmin, (req, res) => {
  const db = getDb()

  const video = db.prepare('SELECT * FROM videos WHERE id = ?').get(req.params.id)

  if (!video) {
    return res.status(404).json({ error: 'Video not found' })
  }

  db.prepare('DELETE FROM videos WHERE id = ?').run(req.params.id)

  if (video.storage_path) {
    const filePath = path.join(storagePath, video.storage_path)
    fs.unlink(filePath, () => {})
  }

  const patterns = ['.mp4', '.mp3', '.m4a', '.webm', '.mkv', '.part', '.ytdl']
  patterns.forEach(ext => {
    const filePath = path.join(storagePath, `${req.params.id}${ext}`)
    fs.unlink(filePath, () => {})
  })

  res.status(204).send()
})

export default router
