import { spawn } from 'child_process'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { getDb } from './db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const processingScript = path.join(__dirname, '..', '..', 'processing', 'download.py')
const storagePath = path.join(__dirname, '..', 'storage')

// In-memory progress tracking
const downloadProgress = new Map()
// Active process tracking for cancellation
const activeProcesses = new Map()

export function getProgress(videoId) {
  return downloadProgress.get(videoId) || null
}

export function getAllProgress() {
  const result = {}
  for (const [id, progress] of downloadProgress) {
    result[id] = progress
  }
  return result
}

export function clearProgress(videoId) {
  downloadProgress.delete(videoId)
}

export function cancelDownload(videoId) {
  const process = activeProcesses.get(videoId)

  if (process) {
    // Kill the Python process
    process.kill('SIGTERM')
    activeProcesses.delete(videoId)
  }

  // Clear progress
  clearProgress(videoId)

  // Update database status to failed
  const db = getDb()
  db.prepare(`
    UPDATE videos SET status = 'failed', error_message = 'Cancelled by user', updated_at = datetime('now')
    WHERE id = ?
  `).run(videoId)

  // Clean up any partial files
  const patterns = ['.mp4', '.mp3', '.m4a', '.webm', '.mkv', '.part', '.ytdl']
  patterns.forEach(ext => {
    const filePath = path.join(storagePath, `${videoId}${ext}`)
    fs.unlink(filePath, () => {})
  })

  return true
}

export function processVideo(videoId, url, formatType = 'progressive', videoItag = null, audioItag = null) {
  const db = getDb()

  // Initialize progress tracking
  downloadProgress.set(videoId, {
    percent: 0,
    step: 'Starting...',
    startedAt: new Date().toISOString()
  })

  db.prepare(`
    UPDATE videos SET status = 'processing', updated_at = datetime('now')
    WHERE id = ?
  `).run(videoId)

  const args = [processingScript, url, storagePath, videoId, formatType]
  if (videoItag) args.push(String(videoItag))
  else args.push('')
  if (audioItag) args.push(String(audioItag))

  const pythonProcess = spawn('python', args)

  // Store process for potential cancellation
  activeProcesses.set(videoId, pythonProcess)

  let lastLine = ''
  let stderr = ''

  pythonProcess.stdout.on('data', (data) => {
    const lines = data.toString().split('\n').filter(line => line.trim())

    for (const line of lines) {
      try {
        const parsed = JSON.parse(line)

        if (parsed.type === 'progress') {
          // Update progress tracking
          downloadProgress.set(videoId, {
            percent: parsed.percent,
            step: parsed.step,
            startedAt: downloadProgress.get(videoId)?.startedAt
          })
        } else {
          // This is the final result
          lastLine = line
        }
      } catch (e) {
        // Non-JSON line, might be the final result
        lastLine = line
      }
    }
  })

  pythonProcess.stderr.on('data', (data) => {
    stderr += data.toString()
    console.error(`Processing stderr: ${data}`)
  })

  pythonProcess.on('close', (code) => {
    // Remove from active processes
    activeProcesses.delete(videoId)

    // Clear progress after a short delay (so frontend can see 100%)
    setTimeout(() => clearProgress(videoId), 2000)

    if (code === 0 && lastLine) {
      try {
        const result = JSON.parse(lastLine)
        db.prepare(`
          UPDATE videos
          SET title = ?, resolution = ?, duration_seconds = ?, thumbnail_url = ?,
              storage_path = ?, format_type = ?, status = 'completed', updated_at = datetime('now')
          WHERE id = ?
        `).run(
          result.title,
          result.resolution,
          result.duration,
          result.thumbnail_url,
          result.file_path,
          result.format_type,
          videoId
        )
        console.log(`Video ${videoId} completed: ${result.resolution}`)
      } catch (e) {
        db.prepare(`
          UPDATE videos
          SET status = 'failed', error_message = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(`Parse error: ${e.message}`, videoId)
      }
    } else {
      db.prepare(`
        UPDATE videos
        SET status = 'failed', error_message = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(stderr || `Exit code ${code}`, videoId)
      console.error(`Video ${videoId} failed`)
    }
  })

  pythonProcess.on('error', (err) => {
    clearProgress(videoId)
    db.prepare(`
      UPDATE videos
      SET status = 'failed', error_message = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(err.message, videoId)
  })
}
