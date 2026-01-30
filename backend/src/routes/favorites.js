import { Router } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { getDb } from '../db.js'
import { authMiddleware } from '../auth.js'

const router = Router()

// All routes require authentication
router.use(authMiddleware)

/**
 * GET /api/favorites - Get all favorite videos for current user
 */
router.get('/', (req, res) => {
  try {
    const db = getDb()
    const favorites = db.prepare(`
      SELECT
        uf.id as favorite_id,
        uf.created_at as favorited_at,
        v.*
      FROM user_favorites uf
      JOIN videos v ON uf.video_id = v.id
      WHERE uf.user_id = ?
      ORDER BY uf.created_at DESC
    `).all(req.user.userId)

    res.json(favorites)
  } catch (err) {
    console.error('Get favorites error:', err)
    res.status(500).json({ error: 'Failed to get favorites' })
  }
})

/**
 * POST /api/favorites/:videoId - Add video to favorites
 */
router.post('/:videoId', (req, res) => {
  try {
    const db = getDb()

    // Check if video exists
    const video = db.prepare('SELECT id FROM videos WHERE id = ?').get(req.params.videoId)
    if (!video) {
      return res.status(404).json({ error: 'Video not found' })
    }

    // Check if already favorited
    const existing = db.prepare(`
      SELECT id FROM user_favorites
      WHERE user_id = ? AND video_id = ?
    `).get(req.user.userId, req.params.videoId)

    if (existing) {
      return res.status(409).json({ error: 'Video already in favorites' })
    }

    // Add to favorites
    const id = uuidv4()
    db.prepare(`
      INSERT INTO user_favorites (id, user_id, video_id)
      VALUES (?, ?, ?)
    `).run(id, req.user.userId, req.params.videoId)

    const favorite = db.prepare('SELECT * FROM user_favorites WHERE id = ?').get(id)
    res.status(201).json(favorite)
  } catch (err) {
    console.error('Add to favorites error:', err)
    res.status(500).json({ error: 'Failed to add to favorites' })
  }
})

/**
 * DELETE /api/favorites/:videoId - Remove video from favorites
 */
router.delete('/:videoId', (req, res) => {
  try {
    const db = getDb()

    const result = db.prepare(`
      DELETE FROM user_favorites
      WHERE user_id = ? AND video_id = ?
    `).run(req.user.userId, req.params.videoId)

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Video not in favorites' })
    }

    res.status(204).send()
  } catch (err) {
    console.error('Remove from favorites error:', err)
    res.status(500).json({ error: 'Failed to remove from favorites' })
  }
})

/**
 * GET /api/favorites/check/:videoId - Check if video is favorited
 */
router.get('/check/:videoId', (req, res) => {
  try {
    const db = getDb()

    const favorite = db.prepare(`
      SELECT id FROM user_favorites
      WHERE user_id = ? AND video_id = ?
    `).get(req.user.userId, req.params.videoId)

    res.json({ isFavorite: !!favorite })
  } catch (err) {
    console.error('Check favorite error:', err)
    res.status(500).json({ error: 'Failed to check favorite status' })
  }
})

export default router
