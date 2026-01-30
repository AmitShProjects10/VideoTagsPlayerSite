PRD — Personal Video Vault (YouTube-Based Ingestion)

1. Project Overview

Project Name: Personal Video Vault
Purpose:
A private, self-hosted application that allows a user to submit a YouTube video URL, ingest the video and its metadata via a backend processing pipeline, store the video in managed storage, and stream it from a custom frontend interface.

Target Audience:
Single user (self-use), developer-operated environment.

Non-Goals:

Public distribution

Multi-user access control

Monetization

Recommendation or social features

2. High-Level Goals

Provide a simple UI for submitting YouTube URLs

Extract video metadata (title, views, duration, thumbnail)

Persist video files in a controllable storage layer

Make stored videos playable from the client application

Maintain a local “video library” view

Ensure system modularity (frontend, backend, processing)

3. System Architecture (Logical)
   [ React Frontend ]
   |
   v
   [ Node.js API Server ]
   |
   v
   [ Python Processing Layer ]
   |
   v
   [ Video Storage ]
   |
   v
   [ Streaming / Delivery ]

Architectural Separation

Frontend: UX, submission, playback, library browsing

Backend (Node): orchestration, API, job control, metadata persistence

Processing (Python): video ingestion + metadata extraction

Storage: durable binary storage

Delivery: browser-compatible streaming

4. Technology Stack
   Frontend

Vite

React

Tailwind CSS

HTML5 <video> player

Fetch / Axios for API communication

Backend

Node.js

Express (or equivalent minimal HTTP framework)

Child-process execution for Python tasks

REST API architecture

Processing Layer

Python 3.x

Video ingestion library (e.g., pytube)

Structured stdout / JSON output back to Node

Storage

Options (select one):

Local filesystem (development / single-machine)

Firebase Storage (cloud-managed, CDN-backed)

Object storage (S3-compatible)

Metadata Persistence

SQLite (initial)

Upgradeable to PostgreSQL if needed

5. Core Functional Requirements
   FR-1: URL Submission

User pastes a YouTube URL into UI

Client validates URL format (basic)

Request sent to backend API

FR-2: Job Orchestration

Backend receives URL

Backend triggers a background processing job

Job runs independently of request lifecycle

Backend tracks job state (pending / processing / completed / failed)

FR-3: Video Processing

Processing layer:

Resolves video metadata

Extracts title, views, duration, thumbnail URL

Downloads video asset

Processing returns:

{
"title": "...",
"views": 123456,
"duration": 320,
"filePath": "...",
"status": "success"
}

FR-4: Storage

Video file is saved to a stable location

Storage path or public URL is recorded

Storage system supports partial reads (seeking)

FR-5: Library View

Frontend displays:

Thumbnail

Title

View count

Duration

Sorted by ingestion date

FR-6: Playback

Client loads video via <video> element

Playback supports:

Seeking

Pause/resume

Fullscreen

6. Non-Functional Requirements
   Performance

Video ingestion is asynchronous

UI remains responsive during processing

Playback starts without full file download (streaming)

Reliability

Failed jobs are logged

Partial downloads are cleaned up

Duplicate URLs are handled gracefully

Maintainability

Clear separation between Node and Python responsibilities

Replaceable processing engine

Replaceable storage provider

Security

Backend not publicly exposed without authentication

Processing runs with restricted permissions

No arbitrary command execution from client input

7. Data Model (Conceptual)
   Video
   Field Type
   id UUID
   source_url string
   title string
   views integer
   duration_seconds integer
   storage_url string
   status enum
   created_at timestamp
8. Execution Plan (Phased)
   Phase 1 — Foundation

Initialize Vite + React + Tailwind

Create Node server with health endpoint

Define Video data model

Phase 2 — Frontend UX

URL input form

Submission state

Library page

Player page

Phase 3 — Backend Orchestration

POST /videos

GET /videos

GET /videos/:id

Background job execution support

Phase 4 — Processing Integration

Python script contract (input/output)

Child-process management

Structured error handling

Phase 5 — Storage & Streaming

Select storage backend

Ensure browser-compatible streaming

Validate seek behavior

Phase 6 — Hardening

Logging

Cleanup logic

Edge cases (duplicates, failures)

9. Open Decisions / Risks

Storage cost vs local disk

Processing time for long videos

Browser compatibility across codecs

Long-term maintainability of ingestion library

10. Success Criteria

User submits URL → video appears in library

Video plays smoothly in browser

System runs unattended

No manual file handling required
