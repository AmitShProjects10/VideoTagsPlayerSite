import { Router } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { getDb } from '../db.js'
import { authMiddleware } from '../auth.js'

const router = Router()

// All routes require authentication
router.use(authMiddleware)

/**
 * GET /api/history - Get watch history for current user
 */
router.get('/', (req, res) => {
  try {
    const db = getDb()

    // Get last 20 watched videos (most recent first)
    const history = db.prepare(`
      SELECT
        wh.id as history_id,
        wh.watched_at,
        v.*
      FROM watch_history wh
      JOIN videos v ON wh.video_id = v.id
      WHERE wh.user_id = ?
      ORDER BY wh.watched_at DESC
      LIMIT 20
    `).all(req.user.userId)

    res.json(history)
  } catch (err) {
    console.error('Get history error:', err)
    res.status(500).json({ error: 'Failed to get watch history' })
  }
})

/**
 * POST /api/history/:videoId - Record video watch
 */
router.post('/:videoId', (req, res) => {
  try {
    const db = getDb()

    // Check if video exists
    const video = db.prepare('SELECT id FROM videos WHERE id = ?').get(req.params.videoId)
    if (!video) {
      return res.status(404).json({ error: 'Video not found' })
    }

    // Add to watch history (allow duplicates - each watch is recorded)
    const id = uuidv4()
    db.prepare(`
      INSERT INTO watch_history (id, user_id, video_id)
      VALUES (?, ?, ?)
    `).run(id, req.user.userId, req.params.videoId)

    // Keep only the last 20 entries per user
    db.prepare(`
      DELETE FROM watch_history
      WHERE user_id = ? AND id NOT IN (
        SELECT id FROM watch_history
        WHERE user_id = ?
        ORDER BY watched_at DESC
        LIMIT 20
      )
    `).run(req.user.userId, req.user.userId)

    const historyEntry = db.prepare('SELECT * FROM watch_history WHERE id = ?').get(id)
    res.status(201).json(historyEntry)
  } catch (err) {
    console.error('Add to history error:', err)
    res.status(500).json({ error: 'Failed to add to history' })
  }
})

/**
 * DELETE /api/history - Clear all watch history
 */
router.delete('/', (req, res) => {
  try {
    const db = getDb()

    db.prepare(`
      DELETE FROM watch_history
      WHERE user_id = ?
    `).run(req.user.userId)

    res.status(204).send()
  } catch (err) {
    console.error('Clear history error:', err)
    res.status(500).json({ error: 'Failed to clear history' })
  }
})

export default router
