# VideoTagsPlayer

A self-hosted multi-user application for downloading YouTube videos and building a personal streaming library. Download videos once, organize them your way with tags, playlists, and favorites.

## Features

### Core Video Management
- Download YouTube videos via URL with format selection
- HD video support (up to 4K with ffmpeg)
- Multiple quality options: progressive (up to 720p), HD video, audio-only (MP3)
- Real-time download progress with live updates
- Download management (cancel active downloads, expand/collapse panel)
- Bulk upload for admin users (upload multiple URLs at once)
- Automatic metadata extraction (title, duration, thumbnail, resolution)
- Browser-based HTML5 video player with seeking support
- Mobile streaming support with byte-range requests
- Auto fullscreen on landscape orientation (mobile)

### Multi-User System
- User authentication with JWT tokens
- Secure password hashing with bcrypt
- Admin user system with role-based permissions
- Default admin account (username: admin, password: admin)
- Personal organization per user
- Shared video library (download once, accessed by all)
- Admin-only video deletion
- Bulk upload feature for admin users

### Personal Organization
- **Tags**: Tag videos with custom labels, autocomplete from your tags, colorful tag badges
- **Playlists**: Create unlimited playlists, add/remove videos directly from playlist page with search, edit playlist details
- **Favorites**: Star your favorite videos, displayed as special system playlist with gradient design
- **Watch History**: Automatically track recently watched videos (last 20)

### Persistent Video Player
- **Mini Player**: Floating bar at bottom, persists across all pages
- **Full Player**: Dedicated watch page with expanded controls, part of normal page flow
- **Single Video Element**: One video element for both modes - never unmounts, seamless transitions
- **iOS Compatible**: Mode switching preserves playback, fullscreen exit resumes playback
- **Seamless Mode Switching**: Time and play state preserved between modes
- Previous/Next video navigation with circular playlist (infinite loop)
- Random mode - shuffles playlist and maintains order during playback
- Repeat mode - replays current video, preserves playlist state when toggled
- Current playlist display with visual indicators
- Click-to-jump within displayed playlist
- Auto-play next video with smart mode handling
- Flow controls with visual feedback (blue for repeat, purple for random)
- Settings persist across sessions (localStorage)
- Collapsible playlist view on watch page
- Scrollable content in full mode (no fixed overlays)

### Search & Discovery
- Search videos by title (live search)
- Filter by tags, resolution, format type
- Sort by date, title, or duration
- Tag-based video discovery

### User Profile Dashboard
- Modern dashboard layout with stats overview
- Followers/Following counters (ready for social features)
- Recently watched section with horizontal scrolling
- Quick access to your tags and playlists
- Mobile-responsive design

### User Interface
- Custom modal system for all confirmations (no browser alerts)
- Success/error/warning/info modal types
- Confirmation dialogs for destructive actions
- Consistent styling and user experience
- Dark theme optimized for video viewing

## Prerequisites

- Node.js 18+
- Python 3.8+
- npm

### Optional (for higher quality downloads)

- **ffmpeg** - Enables merging separate video+audio streams for best quality
  - Windows: `winget install ffmpeg` or download from https://ffmpeg.org
  - Mac: `brew install ffmpeg`
  - Linux: `apt install ffmpeg`

## Setup

### 1. Install dependencies

```bash
# Frontend
cd frontend && npm install

# Backend
cd backend && npm install

# Python processing
pip install -r processing/requirements.txt
```

### 2. Start the servers

```bash
# Terminal 1 - Backend API (port 3001)
cd backend && npm run dev

# Terminal 2 - Frontend (port 5173)
cd frontend && npm run dev
```

### 3. Open the app

Navigate to http://localhost:5173

### Mobile Testing

To test on mobile devices on the same network:

```bash
# Frontend with network access
cd frontend && npm run dev -- --host

# Access via your computer's IP (e.g., http://192.168.1.100:5173)
```

## Database Schema

**SQLite database** at `backend/data/videos.db`:

- `users` - User accounts (id, username, email, password_hash, is_admin, created_at)
- `videos` - Shared video library (id, source_url, title, resolution, format_type, duration_seconds, thumbnail_url, storage_path, status, error_message, created_at, updated_at)
- `user_tags` - Per-user video tags (id, user_id, video_id, tag_name, created_at)
- `playlists` - User playlists (id, user_id, name, description, created_at, updated_at)
- `playlist_videos` - Playlist contents (id, playlist_id, video_id, position, added_at)
- `favorites` - User favorites (id, user_id, video_id, added_at)
- `watch_history` - Watch history (id, user_id, video_id, watched_at)

## Technology Stack

- **Frontend**: React 18, Vite 7, Tailwind CSS, React Router
- **Backend**: Node.js, Express, better-sqlite3
- **Auth**: JWT tokens, bcryptjs password hashing
- **Processing**: Python 3, pytubefix, ffmpeg
- **Real-time**: Server-Sent Events (SSE), Custom browser events
- **Deployment**: Self-hosted

## Project Structure

```
├── frontend/              # React + Vite + Tailwind CSS
│   └── src/
│       ├── api/          # API client modules
│       │   ├── auth.js
│       │   ├── videos.js
│       │   ├── tags.js
│       │   ├── playlists.js
│       │   ├── favorites.js
│       │   └── history.js
│       ├── components/   # Reusable components
│       │   ├── VideoCard.jsx
│       │   ├── TagManager.jsx
│       │   ├── PlaylistSelector.jsx
│       │   ├── DownloadsSidebar.jsx
│       │   ├── BulkUpload.jsx
│       │   └── Modal.jsx
│       ├── pages/        # Route pages
│       │   ├── Library.jsx
│       │   ├── Watch.jsx
│       │   ├── Profile.jsx
│       │   ├── Playlists.jsx
│       │   ├── PlaylistView.jsx
│       │   ├── FavoritesPlaylist.jsx
│       │   ├── Login.jsx
│       │   └── Signup.jsx
│       └── utils/        # Utility functions
│           └── tagColors.js
├── backend/               # Node.js + Express REST API
│   ├── src/
│   │   ├── routes/       # API route handlers
│   │   │   ├── videos.js
│   │   │   ├── auth.js
│   │   │   ├── tags.js
│   │   │   ├── playlists.js
│   │   │   ├── favorites.js
│   │   │   └── history.js
│   │   ├── middleware/   # Express middleware
│   │   │   └── auth.js
│   │   ├── db.js         # SQLite database setup
│   │   ├── processor.js  # Python process manager
│   │   └── index.js      # Server entry point
│   ├── data/             # SQLite database file
│   └── storage/          # Downloaded video files
└── processing/            # Python video downloader
    ├── download.py       # pytubefix downloader
    ├── info.py           # Video metadata fetcher
    └── requirements.txt
```

## API Reference

All endpoints except `/api/auth/*` require JWT authentication via `Authorization: Bearer <token>` header.

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/signup | Register new user `{ "username", "email", "password" }` |
| POST | /api/auth/login | Login `{ "email", "password" }` → returns JWT token |
| GET | /api/auth/me | Get current user info (requires auth) |

### Videos
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/health | Health check |
| GET | /api/videos | List all videos (shared library) |
| GET | /api/videos/:id | Get video details |
| GET | /api/videos/progress | SSE endpoint for real-time download progress |
| POST | /api/videos/info | Fetch video metadata `{ "url" }` |
| POST | /api/videos | Start download `{ "url", "formatType", "videoItag", "audioItag" }` |
| POST | /api/videos/bulk | Bulk upload videos `{ "urls": ["url1", "url2", ...] }` (admin only) |
| POST | /api/videos/:id/cancel | Cancel active download |
| DELETE | /api/videos/:id | Delete video (admin only) |

### Tags (Per-User)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/tags | Get all user's unique tags |
| GET | /api/tags/video/:videoId | Get tags for specific video |
| GET | /api/tags/videos | Get videos grouped by tags |
| POST | /api/tags/video/:videoId | Add tag to video `{ "tagName" }` |
| DELETE | /api/tags/:tagId | Remove specific tag |
| DELETE | /api/tags/library/:tagName | Delete tag from entire library |

### Playlists (Per-User)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/playlists | Get all user's playlists |
| GET | /api/playlists/:id | Get playlist with videos |
| POST | /api/playlists | Create playlist `{ "name", "description" }` |
| PUT | /api/playlists/:id | Update playlist `{ "name", "description" }` |
| DELETE | /api/playlists/:id | Delete playlist |
| POST | /api/playlists/:id/videos | Add video `{ "videoId" }` |
| DELETE | /api/playlists/:id/videos/:videoId | Remove video from playlist |
| PUT | /api/playlists/:id/videos/:videoId/position | Reorder video `{ "position" }` |

### Favorites (Per-User)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/favorites | Get all user's favorite videos |
| GET | /api/favorites/check/:videoId | Check if video is favorited |
| POST | /api/favorites/:videoId | Add video to favorites |
| DELETE | /api/favorites/:videoId | Remove from favorites |

### Watch History (Per-User)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/history | Get watch history (last 20 videos) |
| POST | /api/history/:videoId | Add video to history (auto-cleanup to 20) |
