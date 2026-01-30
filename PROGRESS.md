# Development Progress

## Current Status: Persistent Player Implementation

Last updated: January 2025

### Completed Features

#### Core Video Management
- [x] YouTube video download via URL
- [x] Format selection (360p-1080p+, MP3)
- [x] HD video support with ffmpeg
- [x] Real-time download progress (SSE)
- [x] Video library with grid view
- [x] Search and filter functionality

#### Multi-User System
- [x] User authentication (JWT)
- [x] Admin role with special permissions
- [x] Per-user tags, playlists, favorites
- [x] Watch history tracking

#### Persistent Player (Mini Mode)
- [x] Mini player bar at bottom of screen
- [x] Persists across page navigation
- [x] Play/pause, next/prev controls
- [x] Time sync between mini and full modes
- [x] Volume control with localStorage persistence

#### Video Player (Full Mode)
- [x] Full-screen video player page
- [x] Native video controls
- [x] Playlist panel (collapsible)
- [x] Video info display

#### Playlist Features
- [x] Random mode (shuffle playlist)
- [x] Repeat mode (single video loop)
- [x] Shuffle order persists until disabled
- [x] Repeat preserves shuffle order
- [x] Jump to any video in playlist
- [x] Circular playlist navigation (loops at ends)
- [x] Playlist state tracked in context

#### Mobile Support
- [x] Relative URLs for video sources (Vite proxy)
- [x] iOS video attributes (playsInline, webkit-playsinline)
- [x] Responsive mini player design
- [x] Touch-friendly controls

### Known Issues / Limitations

#### iOS Autoplay Restrictions
- URL changes reset user interaction context
- Mini-to-full mode switch can interrupt playback
- Background playback not supported without PWA

#### Current Architecture
- Two separate video elements (mini and full modes)
- Watch page has its own video element
- Mode switching requires video element sync

### Planned Improvements

#### Single Video Element Architecture
- [ ] Use ONE video element for both modes
- [ ] CSS-based mode switching (no DOM changes)
- [ ] Fixes iOS autoplay issues for mode switching

#### PWA Support
- [ ] Service worker for offline capability
- [ ] Web app manifest for installation
- [ ] Background audio session handling
- [ ] Push notifications for new videos

### Technical Debt

1. **Watch page video sync** - Complex effects to sync two video elements
2. **URL navigation loops** - Required careful ref tracking to prevent infinite loops
3. **Random/Repeat state** - Multiple fields to track (originalVideos, shuffledVideos)

### File Changes This Session

- `frontend/src/contexts/PlayerContext.jsx` - Added shuffledVideos tracking, jumpToIndex
- `frontend/src/components/PersistentPlayer.jsx` - iOS attributes, relative URLs
- `frontend/src/pages/Watch.jsx` - URL sync fixes, jumpToIndex integration
- `CLAUDE.md` - Updated with player architecture docs
