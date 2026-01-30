import { Router } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { getDb } from '../db.js'
import { authMiddleware } from '../auth.js'

const router = Router()

// All routes require authentication
router.use(authMiddleware)

/**
 * GET /api/tags - Get all tags for current user (from library and applied tags)
 */
router.get('/', (req, res) => {
  try {
    const db = getDb()
    // Get tags from both library and applied tags
    const tags = db.prepare(`
      SELECT tag_name FROM user_tag_library WHERE user_id = ?
      UNION
      SELECT DISTINCT tag_name FROM user_tags WHERE user_id = ?
      ORDER BY tag_name ASC
    `).all(req.user.userId, req.user.userId)

    res.json(tags.map(t => t.tag_name))
  } catch (err) {
    console.error('Get tags error:', err)
    res.status(500).json({ error: 'Failed to get tags' })
  }
})

/**
 * POST /api/tags - Create a standalone tag in library
 * Body: { tag_name: string }
 */
router.post('/', (req, res) => {
  const { tag_name } = req.body

  if (!tag_name || !tag_name.trim()) {
    return res.status(400).json({ error: 'Tag name is required' })
  }

  const trimmedTag = tag_name.trim()

  try {
    const db = getDb()

    // Check if tag already exists in library
    const existing = db.prepare(`
      SELECT id FROM user_tag_library
      WHERE user_id = ? AND tag_name = ?
    `).get(req.user.userId, trimmedTag)

    if (existing) {
      return res.status(409).json({ error: 'Tag already exists' })
    }

    // Create tag in library
    const id = uuidv4()
    db.prepare(`
      INSERT INTO user_tag_library (id, user_id, tag_name)
      VALUES (?, ?, ?)
    `).run(id, req.user.userId, trimmedTag)

    const tag = db.prepare('SELECT * FROM user_tag_library WHERE id = ?').get(id)
    res.status(201).json(tag)
  } catch (err) {
    console.error('Create tag error:', err)
    res.status(500).json({ error: 'Failed to create tag' })
  }
})

/**
 * DELETE /api/tags/library/:tagName - Delete a standalone tag from library
 */
router.delete('/library/:tagName', (req, res) => {
  try {
    const db = getDb()
    const tagName = decodeURIComponent(req.params.tagName)

    // Delete tag from library (only if it belongs to user)
    const result = db.prepare(`
      DELETE FROM user_tag_library
      WHERE user_id = ? AND tag_name = ?
    `).run(req.user.userId, tagName)

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Tag not found in library' })
    }

    res.status(204).send()
  } catch (err) {
    console.error('Delete library tag error:', err)
    res.status(500).json({ error: 'Failed to delete tag' })
  }
})

/**
 * GET /api/tags/video/:videoId - Get tags for a specific video (current user)
 */
router.get('/video/:videoId', (req, res) => {
  try {
    const db = getDb()
    const tags = db.prepare(`
      SELECT id, tag_name, created_at
      FROM user_tags
      WHERE user_id = ? AND video_id = ?
      ORDER BY tag_name ASC
    `).all(req.user.userId, req.params.videoId)

    res.json(tags)
  } catch (err) {
    console.error('Get video tags error:', err)
    res.status(500).json({ error: 'Failed to get video tags' })
  }
})

/**
 * POST /api/tags/video/:videoId - Add a tag to a video
 * Body: { tag_name: string }
 * Also adds tag to library if not already there
 */
router.post('/video/:videoId', (req, res) => {
  const { tag_name } = req.body

  if (!tag_name || !tag_name.trim()) {
    return res.status(400).json({ error: 'Tag name is required' })
  }

  const trimmedTag = tag_name.trim()

  try {
    const db = getDb()

    // Check if tag already exists for this user+video
    const existing = db.prepare(`
      SELECT id FROM user_tags
      WHERE user_id = ? AND video_id = ? AND tag_name = ?
    `).get(req.user.userId, req.params.videoId, trimmedTag)

    if (existing) {
      return res.status(409).json({ error: 'Tag already exists on this video' })
    }

    // Add tag to library if not already there (ignore if exists)
    try {
      const libraryId = uuidv4()
      db.prepare(`
        INSERT OR IGNORE INTO user_tag_library (id, user_id, tag_name)
        VALUES (?, ?, ?)
      `).run(libraryId, req.user.userId, trimmedTag)
    } catch (err) {
      // Ignore errors here - tag might already exist
    }

    // Create tag for video
    const id = uuidv4()
    db.prepare(`
      INSERT INTO user_tags (id, user_id, video_id, tag_name)
      VALUES (?, ?, ?, ?)
    `).run(id, req.user.userId, req.params.videoId, trimmedTag)

    const tag = db.prepare('SELECT * FROM user_tags WHERE id = ?').get(id)
    res.status(201).json(tag)
  } catch (err) {
    console.error('Add tag error:', err)
    res.status(500).json({ error: 'Failed to add tag' })
  }
})

/**
 * DELETE /api/tags/:tagId - Remove a tag
 */
router.delete('/:tagId', (req, res) => {
  try {
    const db = getDb()

    // Check if tag exists and belongs to user
    const tag = db.prepare(`
      SELECT id FROM user_tags
      WHERE id = ? AND user_id = ?
    `).get(req.params.tagId, req.user.userId)

    if (!tag) {
      return res.status(404).json({ error: 'Tag not found' })
    }

    db.prepare('DELETE FROM user_tags WHERE id = ?').run(req.params.tagId)
    res.status(204).send()
  } catch (err) {
    console.error('Delete tag error:', err)
    res.status(500).json({ error: 'Failed to delete tag' })
  }
})

/**
 * GET /api/tags/videos - Get all videos with tags for current user
 * Returns videos grouped by tags
 */
router.get('/videos', (req, res) => {
  try {
    const db = getDb()
    const taggedVideos = db.prepare(`
      SELECT
        ut.tag_name,
        v.*
      FROM user_tags ut
      JOIN videos v ON ut.video_id = v.id
      WHERE ut.user_id = ?
      ORDER BY ut.tag_name ASC, v.title ASC
    `).all(req.user.userId)

    // Group by tag
    const grouped = {}
    taggedVideos.forEach(row => {
      if (!grouped[row.tag_name]) {
        grouped[row.tag_name] = []
      }
      grouped[row.tag_name].push(row)
    })

    res.json(grouped)
  } catch (err) {
    console.error('Get tagged videos error:', err)
    res.status(500).json({ error: 'Failed to get tagged videos' })
  }
})

export default router
