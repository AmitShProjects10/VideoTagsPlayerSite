import { Router } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { getDb } from '../db.js'
import { authMiddleware } from '../auth.js'

const router = Router()

// All routes require authentication
router.use(authMiddleware)

/**
 * GET /api/playlists - Get all playlists for current user
 */
router.get('/', (req, res) => {
  try {
    const db = getDb()
    const playlists = db.prepare(`
      SELECT
        p.*,
        COUNT(pv.id) as video_count
      FROM playlists p
      LEFT JOIN playlist_videos pv ON p.id = pv.playlist_id
      WHERE p.user_id = ?
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `).all(req.user.userId)

    res.json(playlists)
  } catch (err) {
    console.error('Get playlists error:', err)
    res.status(500).json({ error: 'Failed to get playlists' })
  }
})

/**
 * GET /api/playlists/:id - Get single playlist with videos
 */
router.get('/:id', (req, res) => {
  try {
    const db = getDb()

    // Get playlist info
    const playlist = db.prepare(`
      SELECT * FROM playlists
      WHERE id = ? AND user_id = ?
    `).get(req.params.id, req.user.userId)

    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' })
    }

    // Get videos in playlist
    const videos = db.prepare(`
      SELECT
        pv.id as playlist_video_id,
        pv.position,
        pv.added_at,
        v.*
      FROM playlist_videos pv
      JOIN videos v ON pv.video_id = v.id
      WHERE pv.playlist_id = ?
      ORDER BY pv.position ASC
    `).all(req.params.id)

    res.json({
      ...playlist,
      videos
    })
  } catch (err) {
    console.error('Get playlist error:', err)
    res.status(500).json({ error: 'Failed to get playlist' })
  }
})

/**
 * POST /api/playlists - Create a new playlist
 * Body: { name: string, description?: string }
 */
router.post('/', (req, res) => {
  const { name, description } = req.body

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Playlist name is required' })
  }

  try {
    const db = getDb()
    const id = uuidv4()

    db.prepare(`
      INSERT INTO playlists (id, user_id, name, description)
      VALUES (?, ?, ?, ?)
    `).run(id, req.user.userId, name.trim(), description?.trim() || null)

    const playlist = db.prepare('SELECT * FROM playlists WHERE id = ?').get(id)
    res.status(201).json({ ...playlist, video_count: 0 })
  } catch (err) {
    console.error('Create playlist error:', err)
    res.status(500).json({ error: 'Failed to create playlist' })
  }
})

/**
 * PUT /api/playlists/:id - Update playlist
 * Body: { name?: string, description?: string }
 */
router.put('/:id', (req, res) => {
  const { name, description } = req.body

  try {
    const db = getDb()

    // Check if playlist exists and belongs to user
    const playlist = db.prepare(`
      SELECT id FROM playlists
      WHERE id = ? AND user_id = ?
    `).get(req.params.id, req.user.userId)

    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' })
    }

    // Build update query dynamically
    const updates = []
    const values = []

    if (name !== undefined) {
      updates.push('name = ?')
      values.push(name.trim())
    }

    if (description !== undefined) {
      updates.push('description = ?')
      values.push(description?.trim() || null)
    }

    if (updates.length === 0) {
      // No actual changes, just update timestamp
      db.prepare(`UPDATE playlists SET updated_at = datetime('now') WHERE id = ?`).run(req.params.id)
    } else {
      // Add timestamp and execute update
      updates.push(`updated_at = datetime('now')`)
      values.push(req.params.id)
      db.prepare(`UPDATE playlists SET ${updates.join(', ')} WHERE id = ?`).run(...values)
    }

    const updated = db.prepare('SELECT * FROM playlists WHERE id = ?').get(req.params.id)
    res.json(updated)
  } catch (err) {
    console.error('Update playlist error:', err)
    res.status(500).json({ error: 'Failed to update playlist' })
  }
})

/**
 * DELETE /api/playlists/:id - Delete playlist
 */
router.delete('/:id', (req, res) => {
  try {
    const db = getDb()

    // Check if playlist exists and belongs to user
    const playlist = db.prepare(`
      SELECT id FROM playlists
      WHERE id = ? AND user_id = ?
    `).get(req.params.id, req.user.userId)

    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' })
    }

    db.prepare('DELETE FROM playlists WHERE id = ?').run(req.params.id)
    res.status(204).send()
  } catch (err) {
    console.error('Delete playlist error:', err)
    res.status(500).json({ error: 'Failed to delete playlist' })
  }
})

/**
 * POST /api/playlists/:id/videos - Add video to playlist
 * Body: { video_id: string }
 */
router.post('/:id/videos', (req, res) => {
  const { video_id } = req.body

  if (!video_id) {
    return res.status(400).json({ error: 'video_id is required' })
  }

  try {
    const db = getDb()

    // Check if playlist exists and belongs to user
    const playlist = db.prepare(`
      SELECT id FROM playlists
      WHERE id = ? AND user_id = ?
    `).get(req.params.id, req.user.userId)

    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' })
    }

    // Check if video exists
    const video = db.prepare('SELECT id FROM videos WHERE id = ?').get(video_id)
    if (!video) {
      return res.status(404).json({ error: 'Video not found' })
    }

    // Check if video already in playlist
    const existing = db.prepare(`
      SELECT id FROM playlist_videos
      WHERE playlist_id = ? AND video_id = ?
    `).get(req.params.id, video_id)

    if (existing) {
      return res.status(409).json({ error: 'Video already in playlist' })
    }

    // Get next position
    const maxPosition = db.prepare(`
      SELECT MAX(position) as max_pos FROM playlist_videos
      WHERE playlist_id = ?
    `).get(req.params.id)

    const nextPosition = (maxPosition?.max_pos || 0) + 1

    // Add video to playlist
    const id = uuidv4()
    db.prepare(`
      INSERT INTO playlist_videos (id, playlist_id, video_id, position)
      VALUES (?, ?, ?, ?)
    `).run(id, req.params.id, video_id, nextPosition)

    const playlistVideo = db.prepare('SELECT * FROM playlist_videos WHERE id = ?').get(id)
    res.status(201).json(playlistVideo)
  } catch (err) {
    console.error('Add video to playlist error:', err)
    res.status(500).json({ error: 'Failed to add video to playlist' })
  }
})

/**
 * DELETE /api/playlists/:playlistId/videos/:videoId - Remove video from playlist
 */
router.delete('/:playlistId/videos/:videoId', (req, res) => {
  try {
    const db = getDb()

    // Check if playlist belongs to user
    const playlist = db.prepare(`
      SELECT id FROM playlists
      WHERE id = ? AND user_id = ?
    `).get(req.params.playlistId, req.user.userId)

    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' })
    }

    // Delete the video from playlist
    const result = db.prepare(`
      DELETE FROM playlist_videos
      WHERE playlist_id = ? AND video_id = ?
    `).run(req.params.playlistId, req.params.videoId)

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Video not in playlist' })
    }

    // Reorder remaining videos
    const videos = db.prepare(`
      SELECT id, position FROM playlist_videos
      WHERE playlist_id = ?
      ORDER BY position ASC
    `).all(req.params.playlistId)

    videos.forEach((video, index) => {
      db.prepare(`
        UPDATE playlist_videos
        SET position = ?
        WHERE id = ?
      `).run(index + 1, video.id)
    })

    res.status(204).send()
  } catch (err) {
    console.error('Remove video from playlist error:', err)
    res.status(500).json({ error: 'Failed to remove video from playlist' })
  }
})

/**
 * PUT /api/playlists/:playlistId/videos/:videoId/position - Reorder video in playlist
 * Body: { position: number }
 */
router.put('/:playlistId/videos/:videoId/position', (req, res) => {
  const { position } = req.body

  if (typeof position !== 'number' || position < 1) {
    return res.status(400).json({ error: 'Invalid position' })
  }

  try {
    const db = getDb()

    // Check if playlist belongs to user
    const playlist = db.prepare(`
      SELECT id FROM playlists
      WHERE id = ? AND user_id = ?
    `).get(req.params.playlistId, req.user.userId)

    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' })
    }

    // Get current video
    const video = db.prepare(`
      SELECT * FROM playlist_videos
      WHERE playlist_id = ? AND video_id = ?
    `).get(req.params.playlistId, req.params.videoId)

    if (!video) {
      return res.status(404).json({ error: 'Video not in playlist' })
    }

    const oldPosition = video.position

    // Update position
    db.prepare(`
      UPDATE playlist_videos
      SET position = ?
      WHERE id = ?
    `).run(position, video.id)

    // Reorder other videos
    if (position < oldPosition) {
      // Moving up, shift others down
      db.prepare(`
        UPDATE playlist_videos
        SET position = position + 1
        WHERE playlist_id = ? AND position >= ? AND position < ? AND id != ?
      `).run(req.params.playlistId, position, oldPosition, video.id)
    } else if (position > oldPosition) {
      // Moving down, shift others up
      db.prepare(`
        UPDATE playlist_videos
        SET position = position - 1
        WHERE playlist_id = ? AND position > ? AND position <= ? AND id != ?
      `).run(req.params.playlistId, oldPosition, position, video.id)
    }

    res.json({ success: true })
  } catch (err) {
    console.error('Reorder video error:', err)
    res.status(500).json({ error: 'Failed to reorder video' })
  }
})

export default router
