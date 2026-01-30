import Database from 'better-sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'
import bcrypt from 'bcryptjs'
import { v4 as uuidv4 } from 'uuid'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dbPath = path.join(__dirname, '..', 'data', 'videos.db')

let db

export function getDb() {
  if (!db) {
    db = new Database(dbPath)
    db.pragma('journal_mode = WAL')
  }
  return db
}

export function initDatabase() {
  const db = getDb()

  db.exec(`
    CREATE TABLE IF NOT EXISTS videos (
      id TEXT PRIMARY KEY,
      source_url TEXT NOT NULL UNIQUE,
      title TEXT,
      resolution TEXT,
      format_type TEXT DEFAULT 'progressive',
      duration_seconds INTEGER,
      thumbnail_url TEXT,
      storage_path TEXT,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'processing', 'completed', 'failed')),
      error_message TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      is_admin INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_tags (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      video_id TEXT NOT NULL,
      tag_name TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE,
      UNIQUE(user_id, video_id, tag_name)
    );

    CREATE TABLE IF NOT EXISTS playlists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS playlist_videos (
      id TEXT PRIMARY KEY,
      playlist_id TEXT NOT NULL,
      video_id TEXT NOT NULL,
      position INTEGER NOT NULL,
      added_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
      FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE,
      UNIQUE(playlist_id, video_id)
    );

    CREATE TABLE IF NOT EXISTS user_tag_library (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      tag_name TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, tag_name)
    );

    CREATE TABLE IF NOT EXISTS watch_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      video_id TEXT NOT NULL,
      watched_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_favorites (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      video_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE,
      UNIQUE(user_id, video_id)
    );

    CREATE INDEX IF NOT EXISTS idx_user_tags_user_id ON user_tags(user_id);
    CREATE INDEX IF NOT EXISTS idx_user_tags_video_id ON user_tags(video_id);
    CREATE INDEX IF NOT EXISTS idx_playlists_user_id ON playlists(user_id);
    CREATE INDEX IF NOT EXISTS idx_playlist_videos_playlist_id ON playlist_videos(playlist_id);
    CREATE INDEX IF NOT EXISTS idx_user_tag_library_user_id ON user_tag_library(user_id);
    CREATE INDEX IF NOT EXISTS idx_watch_history_user_id ON watch_history(user_id);
    CREATE INDEX IF NOT EXISTS idx_watch_history_video_id ON watch_history(video_id);
    CREATE INDEX IF NOT EXISTS idx_user_favorites_user_id ON user_favorites(user_id);
    CREATE INDEX IF NOT EXISTS idx_user_favorites_video_id ON user_favorites(video_id);
  `)

  console.log('Database initialized with multi-user tables')

  // Run migrations for existing databases
  runMigrations(db)

  // Create default admin user if it doesn't exist
  createDefaultAdmin(db)
}

function runMigrations(db) {
  // Check if is_admin column exists in users table
  const columns = db.prepare('PRAGMA table_info(users)').all()
  const hasIsAdmin = columns.some(col => col.name === 'is_admin')

  if (!hasIsAdmin) {
    console.log('Running migration: Adding is_admin column to users table')
    db.prepare('ALTER TABLE users ADD COLUMN is_admin INTEGER DEFAULT 0').run()
  }
}

function createDefaultAdmin(db) {
  const existingAdmin = db.prepare('SELECT id FROM users WHERE username = ?').get('admin')

  if (!existingAdmin) {
    const passwordHash = bcrypt.hashSync('admin', 10)
    const adminId = uuidv4()

    db.prepare(`
      INSERT INTO users (id, username, email, password_hash, is_admin)
      VALUES (?, ?, ?, ?, 1)
    `).run(adminId, 'admin', 'admin@local', passwordHash)

    console.log('Default admin user created (username: admin, password: admin)')
  }
}
