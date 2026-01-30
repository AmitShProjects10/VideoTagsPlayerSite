# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

VideoTagsPlayer - A self-hosted application for ingesting YouTube videos via URL, storing them locally, and streaming them from a custom frontend. Single-user, developer-operated environment.

## Architecture

```
frontend/          React + Vite + Tailwind CSS (port 5173)
    ↓ proxy /api, /storage
backend/           Node.js + Express REST API (port 3001)
    ↓ spawns
processing/        Python + pytubefix for video download
    ↓ saves to
backend/storage/   Downloaded video files
```

## Development Commands

```bash
# Frontend (terminal 1)
cd frontend && npm install && npm run dev

# Backend (terminal 2)
cd backend && npm install && npm run dev

# Python dependencies (one-time)
pip install -r processing/requirements.txt

# Optional: Install ffmpeg for HD video (1080p+)
winget install Gyan.FFmpeg --source winget
```

## API Endpoints

- `GET /api/health` - Health check
- `GET /api/videos` - List all videos
- `GET /api/videos/:id` - Get single video
- `GET /api/videos/progress` - SSE endpoint for real-time download progress
- `POST /api/videos/info` - Fetch video metadata and format options `{ "url": "..." }`
- `POST /api/videos` - Start video download `{ "url", "formatType", "videoItag", "audioItag" }`
- `DELETE /api/videos/:id` - Delete video

## Data Model

SQLite database at `backend/data/videos.db`:
- `id` (UUID), `source_url`, `title`, `resolution`, `format_type`
- `duration_seconds`, `thumbnail_url`, `storage_path`
- `status`, `error_message`, `created_at`, `updated_at`

Video status: `pending` → `processing` → `completed` | `failed`
Format types: `progressive` (up to 720p), `video` (HD with ffmpeg), `audio` (MP3)

## Frontend Routes

- `/` - Library page with URL input, format selection, and video grid
- `/watch/:id` - Video player page (fullscreen mode of persistent player)
- `/playlists` - User playlists management
- `/playlists/:id` - Individual playlist view
- `/profile` - User profile with stats and recent activity

## Key Files

**Backend:**
- [backend/src/index.js](backend/src/index.js) - Express server entry point
- [backend/src/db.js](backend/src/db.js) - SQLite database initialization
- [backend/src/routes/videos.js](backend/src/routes/videos.js) - Video API routes + SSE progress
- [backend/src/processor.js](backend/src/processor.js) - Python process spawner + progress tracking

**Frontend:**
- [frontend/src/App.jsx](frontend/src/App.jsx) - React Router setup
- [frontend/src/pages/Library.jsx](frontend/src/pages/Library.jsx) - Main library page
- [frontend/src/pages/Watch.jsx](frontend/src/pages/Watch.jsx) - Video player page
- [frontend/src/api/videos.js](frontend/src/api/videos.js) - API client
- [frontend/src/components/UrlForm.jsx](frontend/src/components/UrlForm.jsx) - URL input + format selection
- [frontend/src/components/VideoCard.jsx](frontend/src/components/VideoCard.jsx) - Video thumbnail card
- [frontend/src/components/DownloadsSidebar.jsx](frontend/src/components/DownloadsSidebar.jsx) - Real-time download progress
- [frontend/src/components/PersistentPlayer.jsx](frontend/src/components/PersistentPlayer.jsx) - Mini player bar (persistent across pages)
- [frontend/src/contexts/PlayerContext.jsx](frontend/src/contexts/PlayerContext.jsx) - Player state management

**Processing:**
- [processing/download.py](processing/download.py) - pytubefix video downloader with progress
- [processing/info.py](processing/info.py) - Fetch video metadata and available formats

## Features

- **Format Selection**: Choose resolution (360p-1080p+) and format (MP4/MP3) before download
- **Real-time Progress**: Downloads show progress in a floating sidebar
- **HD Video Support**: 1080p+ requires ffmpeg (auto-merges video+audio streams)
- **Audio Extraction**: Download as MP3 with automatic conversion

## Persistent Player Architecture

The player uses a shared context (`PlayerContext`) that manages:
- `currentVideo` - Currently playing video
- `playlist` - Current playlist with videos, currentIndex, originalVideos, shuffledVideos
- `isPlaying` - Play/pause state
- `currentTime` - Playback position (synced between mini and full modes)

**Playlist Structure:**
```javascript
{
  videos: [],           // Currently displayed playlist
  currentIndex: 0,      // Position in videos array
  name: '',             // Playlist name
  id: '',               // Playlist ID
  originalVideos: [],   // TRUE original order (never changes)
  shuffledVideos: []    // Shuffled order (persists until random disabled)
}
```

**Key Functions:**
- `playPlaylist(videos, startIndex, name, id)` - Start playlist (applies random/repeat on load)
- `jumpToIndex(index)` - Jump to video in current playlist (no playlist recreation)
- `playNext()` / `playPrevious()` - Navigate playlist
- `setRepeat(enabled)` - Toggle repeat mode (single video loop)
- `setRandom(enabled)` - Toggle shuffle mode (preserves shuffle order)

**Random/Repeat Priority:**
- Repeat has priority over random
- Random shuffle is created once and persists until disabled
- Toggling repeat while random is on preserves the shuffled order

## Mobile Considerations

- Video sources use relative URLs (`/storage/...`) for Vite proxy compatibility
- iOS requires `playsInline`, `webkit-playsinline` attributes for inline playback
- iOS autoplay restrictions: URL changes reset user interaction context
- For mobile testing: run with `npm run dev -- --host` and access via computer's IP
