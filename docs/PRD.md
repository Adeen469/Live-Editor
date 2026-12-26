# Product Requirements Document (PRD)
## Live — Real-Time Collaborative Code Editor

**Version:** 1.0  
**Date:** March 12, 2026  
**Status:** Active Development  

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Product Vision & Goals](#2-product-vision--goals)
3. [Target Audience & User Personas](#3-target-audience--user-personas)
4. [Technology Stack](#4-technology-stack)
5. [System Architecture](#5-system-architecture)
6. [Feature Specifications](#6-feature-specifications)
   - 6.1 Authentication & Identity
   - 6.2 Room System
   - 6.3 Real-Time Code Editor
   - 6.4 Filesystem & Workspace Management
   - 6.5 AI Assistant & Code Agent
   - 6.6 Terminal / Code Execution
   - 6.7 File Sharing & Download
   - 6.8 Database-Backed File Storage
7. [Database Schema](#7-database-schema)
8. [API Reference](#8-api-reference)
9. [Socket.io Events Reference](#9-socketio-events-reference)
10. [Non-Functional Requirements](#10-non-functional-requirements)
11. [Security Requirements](#11-security-requirements)
12. [Future Roadmap](#12-future-roadmap)

---

## 1. Executive Summary

**Live** is a real-time collaborative code editor designed for developers who need to write, edit, and execute code together simultaneously. It provides a browser-based IDE experience with a shared workspace, live multi-user editing powered by Socket.io, an integrated AI assistant (Groq / LLaMA 3.3), an in-browser terminal with process management, and a PIN-protected room system that controls access.

### Core Value Propositions
- **Instant rooms** — create a collaborative session in seconds with a 6-digit PIN
- **True real-time sync** — every keystroke and filesystem change is broadcast to all room members
- **AI-powered** — three AI modes: code assistant, code analyzer, and autonomous AI agent
- **Full IDE in the browser** — Monaco editor, hierarchical file tree, folder management, and in-browser terminal
- **Secure by default** — session-based auth, PIN-hashed rooms, path traversal protection, rate limiting

---

## 2. Product Vision & Goals

### Vision
> *A frictionless browser IDE where any team can spin up a shared coding session, write and run code together in real time, and get AI help — without installing anything.*

### Goals

| Priority | Goal |
|----------|------|
| P0 | Secure authentication (local, Google OAuth, GitHub OAuth) |
| P0 | PIN-protected room creation and joining |
| P0 | Real-time multi-user file editing via Socket.io |
| P0 | Persistent file storage per room (MySQL + local workspace) |
| P1 | Hierarchical folder/file tree with create, rename, delete |
| P1 | In-browser terminal: execute shell commands, stream output, kill processes |
| P1 | AI code assistant (explain, fix, improve, generate) |
| P1 | AI code analyzer with structured output (bugs, performance, security, score) |
| P2 | Autonomous AI agent that can edit/create/delete/rename files |
| P2 | File upload (single + directory drag-and-drop) |
| P2 | File/folder download (single file or folder as ZIP) |
| P2 | Share links (per-file with optional expiry) |
| P3 | Soft-delete via trash system (`.trash/` in workspace) |
| P3 | Monaco IntelliSense / completion provider |

---

## 3. Target Audience & User Personas

### Persona 1 — Pair Programmers
- Two developers want to write code together in real time without screen sharing
- Create a room, share the Room ID + PIN, and instantly collaborate

### Persona 2 — Coding Interview Candidate & Interviewer
- Interviewer creates a room, shares credentials with the candidate
- Both see every edit live; interviewer can observe and run code instantly

### Persona 3 — Remote Study Group
- Students collaborating on a homework assignment or project
- Shared terminal lets one person run tests while others watch output live

### Persona 4 — Solo Developer Needing AI Help
- Uses the AI assistant to explain a tricky function or fix a bug
- AI agent autonomously refactors multiple files at once based on a natural language prompt

---

## 4. Technology Stack

### Backend
| Layer | Technology | Version |
|-------|-----------|---------|
| Runtime | Node.js (ESM) | v18+ |
| Framework | Express.js | ^4.21 |
| Database | MySQL | 8+ |
| ORM/Query | mysql2 | ^3.16 |
| Authentication | Passport.js (local, Google, GitHub) | ^0.7 |
| Password Hashing | bcryptjs | ^3.0 |
| Sessions | express-session | ^1.19 |
| Real-time | Socket.io | ^4.8 |
| File Uploads | Multer | ^1.4 |
| Archiving | archiver | ^5.3 |
| AI | Groq API (LLaMA 3.3 70B) | HTTP fetch |
| Rate Limiting | express-rate-limit | ^8.2 |
| Environment | dotenv | ^17.2 |

### Frontend
| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | React | ^19.1 |
| Build Tool | Vite | ^7.1 |
| Code Editor | Monaco Editor (@monaco-editor/react) | ^4.7 |
| Real-time | socket.io-client | ^4.8 |
| Props Validation | prop-types | ^15.8 |

---

## 5. System Architecture

```
┌──────────────────────────────────────────────────────────┐
│              React SPA — Vite (port 5173)                │
│                                                          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────┐   │
│  │  Login   │ │  Room    │ │  Monaco  │ │ AI Panel  │   │
│  │  .jsx    │ │  Manager │ │  Editor  │ │ / Agent   │   │
│  └──────────┘ └──────────┘ └──────────┘ └───────────┘   │
│              ┌──────────────────────┐                    │
│              │  FileTree.jsx        │                    │
│              └──────────────────────┘                    │
└───────────────────┬────────────────────────────────────┘
                    │ HTTP + WebSocket
┌───────────────────▼────────────────────────────────────┐
│       Express API + Socket.io Server (port 5003)       │
│                                                        │
│  REST API           │   Socket.io Namespaces           │
│  /api/auth          │   connection (session auth)       │
│  /api/rooms         │   joinRoom / leaveRoom            │
│  /api/files         │   codeChange                      │
│  /api/fs/:roomId    │   fileCreated / fileDeleted       │
│  /api/ide/exec      │   execOutput / execExit           │
│  /api/ai            │   fsChange                        │
│  /api/share         │   execStart                       │
└──────────┬──────────┴───────────────────────────────────┘
           │
┌──────────▼──────────┐   ┌───────────────────────────────┐
│   MySQL Database    │   │   Local Workspace Storage      │
│  code_editor_db     │   │   /workspaces/<roomId>/        │
│                     │   │   (actual files on disk)       │
└─────────────────────┘   └───────────────────────────────┘
           │
┌──────────▼──────────────────┐
│    External Services        │
│  • Groq API (LLaMA 3.3 70B) │
│  • Google OAuth 2.0         │
│  • GitHub OAuth              │
└─────────────────────────────┘
```

### Key Design Decisions
- **Dual storage model** — MySQL stores file metadata and content (for DB-backed files); the local filesystem under `/workspaces/<roomId>/` stores actual project files for terminal execution
- **Session-based auth for sockets** — Passport sessions shared with Socket.io engine to avoid separate token management
- **ESM throughout backend** — `"type": "module"` in package.json; all imports use ES module syntax
- **CORS locked to port 5173** — backend explicitly allows only the Vite dev server origin with credentials

---

## 6. Feature Specifications

### 6.1 Authentication & Identity

#### 6.1.1 Local Username/Password
- `POST /api/auth/register` — registers with `username` + `password`; password bcrypt-hashed (10 rounds); auto-logs in via `req.login()`
- `POST /api/auth/login` — Passport `local` strategy; returns session cookie on success
- `POST /api/auth/logout` — destroys session
- `GET /api/auth/me` — returns current user or 401

#### 6.1.2 Google OAuth 2.0
- `GET /api/auth/google` — redirects to Google consent screen (`profile`, `email` scopes)
- `GET /api/auth/google/callback` — Passport callback; on success redirects to `http://localhost:5173`
- `google_id` stored in users table for subsequent logins

#### 6.1.3 GitHub OAuth
- `GET /auth/github` — redirects to GitHub consent screen (`user:email` scope)
- `GET /auth/github/callback` — Passport callback; redirects to frontend
- Mounted at both `/auth` and `/api/auth` to handle different registered callback URLs
- `github_id` stored in users table

#### 6.1.4 Session Management
- `express-session` with 24-hour cookie expiry
- Session secret loaded from environment variable
- Session instance shared with Socket.io engine (`io.engine.use(sessionMiddleware)`)
- Socket connections rejected if `req.session.passport.user` is absent

#### 6.1.5 User Model Fields
```
id, username, password (nullable for OAuth), google_id, github_id, avatar_url, created_at
```

---

### 6.2 Room System

#### Overview
Rooms are isolated collaborative workspaces. Each room has a unique 6-character alphanumeric ID and a 6-digit numeric PIN. All collaborators who know the Room ID and PIN can join.

#### Room Creation
- `POST /api/rooms/create` — requires authentication
- PIN validated: must be exactly 6 digits
- Room ID generated uniquely (checked against DB for collisions)
- PIN bcrypt-hashed (10 rounds) before storage
- Session updated with `authorizedRooms[roomId] = true` (saved explicitly before response)

#### Room Joining
- `POST /api/rooms/join` — requires authentication
- Room ID validated: 6 alphanumeric characters
- PIN compared against stored hash via `bcrypt.compare()`
- Failed attempts logged; rate-limited to 10 join attempts per 15 minutes per IP
- On success, session updated with room authorization

#### Room Authorization
- Socket.io connections check `req.session.authorizedRooms[roomId]` before any room-scoped operation
- IDE exec and filesystem endpoints check session authorization independently (belt-and-suspenders)

#### Room Manager UI
- `RoomManager.jsx` — screen shown after login; options to create or join a room
- Inputs: Room ID field + PIN field
- On success, user is navigated into the editor view for that room

---

### 6.3 Real-Time Code Editor

#### Monaco Editor Integration
- `@monaco-editor/react` wraps the Monaco Editor
- Language auto-detected from file extension
- Full syntax highlighting, line numbers, IntelliSense base
- `completionProvider.js` provides custom completion items

#### Real-Time Sync
- On every `onChange` event, the frontend emits a `codeChange` Socket.io event with `{ roomId, fileId, content }`
- Server receives, persists to DB, and broadcasts to all other sockets in the room except the sender
- All connected users see edits within milliseconds

#### File Selection
- Selecting a file in `FileTree.jsx` loads content into the editor
- Editor state reset on file switch

---

### 6.4 Filesystem & Workspace Management

#### Dual Storage Layers

| Layer | Where | Use Case |
|-------|-------|---------|
| DB files | MySQL `files` table | Real-time collaboration (content in DB) |
| Workspace files | `/workspaces/<roomId>/` on disk | Terminal execution, native file ops |

#### Workspace Isolation
- Each room has its own directory: `WORKSPACES_ROOT/<roomId>/`
- All filesystem API paths are resolved and validated to stay inside the workspace (path traversal prevention with `path.resolve()` check)
- Dangerous paths that escape the workspace return 400

#### Filesystem API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/fs/:roomId/list` | GET | List directory contents; `?recursive=true` for full tree |
| `/api/fs/:roomId/read` | POST | Read file content as UTF-8 text |
| `/api/fs/:roomId/write` | POST | Write/overwrite file content |
| `/api/fs/:roomId/mkdir` | POST | Create a directory |
| `/api/fs/:roomId/delete` | DELETE | Soft-delete: moves to `.trash/<timestamp>/` instead of permanent removal |
| `/api/fs/:roomId/upload` | POST | Upload one or more files (preserving relative paths for directory uploads) |
| `/api/fs/:roomId/download` | GET | Download a file (direct) or folder (as ZIP archive) |
| `/api/fs/:roomId/share` | POST | Generate a share link token for a workspace path |

Every write operation emits a `fsChange` Socket.io event to the room so all clients refresh their file trees.

#### Soft Delete / Trash
- Deletes move the file/folder to `.trash/<timestamp>/<original-path>` within the workspace
- Root workspace directory deletion is explicitly blocked
- Trash can be cleaned up manually or via a future scheduled task

#### Folder Management
- MySQL `folders` table stores hierarchical folder structure per room
- `parent_folder_id` self-reference enables unlimited nesting depth
- Unique constraint: `(room_id, folder_name, parent_folder_id)` prevents duplicate names in the same location
- `FileTree.jsx` renders the hierarchy with expand/collapse nodes

#### File Upload
- Multer stores files in OS temp dir first
- Relative paths preserved for directory uploads via `path_<fieldname>` body fields
- Destination resolved inside workspace with traversal check
- Post-upload: `fsChange` event broadcast to room

#### File Download
- Single file: served via `res.download()`
- Folder: streamed as a ZIP archive using `archiver` with `zlib` compression level 6

---

### 6.5 AI Assistant & Code Agent

#### AI Infrastructure
- All AI calls proxied through `/api/ai/*` to Groq API
- Model: `llama-3.3-70b-versatile`
- Temperature: 0.3 (low for deterministic code output)
- Max tokens: 2048
- Raw text fallback if JSON parse fails
- Health check endpoint: `GET /api/ai/health`

#### AI Panel (`AiPanel.jsx`)
Provides four interaction modes:

| Action | Endpoint | System Prompt Behavior |
|--------|----------|----------------------|
| `explain` | `POST /api/ai/ask` | Explain the code clearly |
| `fix` | `POST /api/ai/ask` | Find and fix bugs; show fixed version |
| `improve` | `POST /api/ai/ask` | Suggest code improvements |
| `generate` | `POST /api/ai/ask` | Write code for a described task using current file as context |
| Free-form chat | `POST /api/ai/ask` | General developer Q&A |

Response rendered in `AIAgent.jsx` with syntax-highlighted code blocks.

#### Code Analyzer (`POST /api/ai/analyze`)
Analyzes any code snippet and returns a structured report:

```
🐛 BUGS: (list bugs or "None found")
⚡ PERFORMANCE: (list issues or "Looks good")
🔒 SECURITY: (list concerns or "No issues")
💡 SUGGESTIONS: (2-3 actionable ideas)
✅ SCORE: X/10
```

- Skips analysis if file is empty or contains only placeholder text
- Max ~250 words response for conciseness

#### AI Agent (`POST /api/ai/agent`)
Autonomous multi-file editing agent:
- Input: `{ prompt, files[], language }`
- `files` is an array of `{ file_id, filename, content }` from the room
- Returns a **raw JSON array** of actions:

| Action Type | Fields |
|-------------|--------|
| `edit` | `file_id`, `filename`, `content` (full), `reason` |
| `create` | `filename`, `content` (full), `reason` |
| `delete` | `file_id`, `filename`, `reason` |
| `rename` | `file_id`, `filename`, `newFilename`, `reason` |

- AI must return complete file content for edit/create (no partial diffs)
- Frontend applies each action to the DB + notifies room via Socket.io

---

### 6.6 Terminal / Code Execution

#### Architecture
- `POST /api/ide/exec` — spawns shell commands in the room's workspace directory
- Uses Node.js `child_process.spawn()` with `{ shell: true }` for cross-platform compatibility
- stdout, stderr, and exit events streamed over Socket.io in real time to all room members
- `POST /api/ide/kill` — terminates a running process by `processId`
- In-memory `Map<processId, { proc, roomId, ownerUserId }>` tracks all running processes

#### Safety Filtering
Regex check blocks obviously dangerous commands before execution:
```
rm -rf, sudo, shutdown, reboot, :>, >&, nc -e, curl http, wget http
```

#### Authorization
- Session must have `passport.user` (authenticated)
- Session must have `authorizedRooms[roomId] = true` (room member)
- Process belongs to the requesting room (checked on kill)

#### Socket.io Streaming Events

| Event | Payload | Description |
|-------|---------|-------------|
| `execStart` | `{ roomId, processId, pid, command }` | Process started |
| `execOutput` | `{ roomId, processId, type: 'stdout'|'stderr'|'done', data }` | Incremental output chunk |
| `execExit` | `{ roomId, processId, code, signal }` | Process finished |

All room members see the terminal output live.

---

### 6.7 File Sharing & Download

#### Share Links
- `POST /api/fs/:roomId/share` — generates a random 8-character token for a workspace path
- `POST /api/files/:fileId/share` — generates share link for a DB-backed file
- Optional `expiresInSec` field — share link auto-expires after the given duration
- In-memory `Map<token, { roomId, path, expires }>` (non-persistent; reset on server restart)
- `GET /api/share/:token` — serves the shared content; returns 410 if expired

#### Download
- Workspace files and folders downloadable via `GET /api/fs/:roomId/download?path=<rel>`
- DB files downloadable via `GET /api/files/:fileId/download`
- Folders zipped on the fly using `archiver`; filename derived from folder name

---

### 6.8 Database-Backed File Storage

#### DB Files vs. Workspace Files
| Aspect | DB Files (MySQL) | Workspace Files (Disk) |
|--------|-----------------|----------------------|
| Storage | `files.content LONGTEXT` | Physical files on disk |
| Real-time sync | Socket.io `codeChange` | Socket.io `fsChange` |
| Execute-ready | No | Yes (terminal can run them) |
| Download | `/api/files/:fileId/download` | `/api/fs/:roomId/download` |

#### DB File Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `GET /api/files/:roomId` | GET | List all DB files for room |
| `POST /api/files` | POST | Create a new DB file (`roomId`, `filename`, `content`) |
| `PUT /api/files/:fileId` | PUT | Update file content |
| `DELETE /api/files/:fileId` | DELETE | Delete DB file |
| `GET /api/files/:fileId/download` | GET | Download file as attachment |

On create, a `fileCreated` Socket.io event is emitted to the room. On change via socket, content is persisted and broadcast.

---

## 7. Database Schema

```sql
-- Database
CREATE DATABASE IF NOT EXISTS code_editor_db;

-- Users table
users (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  username    VARCHAR(255) NOT NULL,
  password    VARCHAR(255),              -- NULL for OAuth-only accounts
  google_id   VARCHAR(255),
  github_id   VARCHAR(255),
  avatar_url  VARCHAR(255),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)

-- Rooms table
rooms (
  room_id     VARCHAR(6) PRIMARY KEY,   -- 6-char alphanumeric, auto-generated
  pin_hash    VARCHAR(255) NOT NULL,    -- bcrypt hash of 6-digit PIN
  created_by  INT NOT NULL FK → users(id) ON DELETE CASCADE,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_created_by (created_by)
)

-- Folders table (hierarchical, self-referencing)
folders (
  folder_id        INT AUTO_INCREMENT PRIMARY KEY,
  room_id          VARCHAR(6) NOT NULL FK → rooms(room_id) ON DELETE CASCADE,
  folder_name      VARCHAR(255) NOT NULL,
  parent_folder_id INT FK → folders(folder_id) ON DELETE CASCADE,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_folder_in_location (room_id, folder_name, parent_folder_id),
  INDEX idx_parent (parent_folder_id)
)

-- Files table (DB-backed content)
files (
  file_id    INT AUTO_INCREMENT PRIMARY KEY,
  room_id    VARCHAR(6) NOT NULL FK → rooms(room_id) ON DELETE CASCADE,
  filename   VARCHAR(255) NOT NULL,
  folder_id  INT FK → folders(folder_id) ON DELETE CASCADE,
  content    LONGTEXT,                  -- Full file content stored in DB
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_file_in_location (room_id, filename, folder_id),
  INDEX idx_folder (folder_id)
)
```

---

## 8. API Reference

### Authentication
```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
GET    /api/auth/me
GET    /api/auth/google
GET    /api/auth/google/callback
GET    /auth/github
GET    /auth/github/callback
```

### Room Management
```
POST   /api/rooms/create         — create room (auth required)
POST   /api/rooms/join           — join room (auth required, rate-limited: 10/15min)
```

### DB-Backed Files
```
GET    /api/files/:roomId        — list all files in room
POST   /api/files                — create file { roomId, filename, content }
PUT    /api/files/:fileId        — update file content { content }
DELETE /api/files/:fileId        — delete file
GET    /api/files/:fileId/download — download file as attachment
POST   /api/files/:fileId/share  — create share link { expiresInSec? }
```

### Workspace Filesystem
```
GET    /api/fs/:roomId/list      — list dir (?path=&recursive=true)
POST   /api/fs/:roomId/read      — read file { path }
POST   /api/fs/:roomId/write     — write file { path, content }
POST   /api/fs/:roomId/mkdir     — create folder { path }
DELETE /api/fs/:roomId/delete    — soft-delete { path } (moves to .trash/)
POST   /api/fs/:roomId/upload    — upload files (multipart)
GET    /api/fs/:roomId/download  — download file or folder zip (?path=)
POST   /api/fs/:roomId/share     — share link { path, expiresInSec? }
```

### IDE Terminal
```
POST   /api/ide/exec             — execute command { roomId, command }
POST   /api/ide/kill             — kill process { roomId, processId }
```

### AI
```
GET    /api/ai/health            — Groq API connectivity check
POST   /api/ai/ask               — code assistant { question, code, action }
POST   /api/ai/analyze           — code analyzer { code, language }
POST   /api/ai/agent             — AI agent { prompt, files[], language }
```

### Share Links
```
GET    /api/share/:token         — serve shared file/folder (or 410 if expired)
```

---

## 9. Socket.io Events Reference

### Connection
- Requires session with `req.session.passport.user` — rejected with error otherwise
- `socket.userId` set to the authenticated user's ID on connect

### Room Events (client → server)

| Event | Payload | Description |
|-------|---------|-------------|
| `joinRoom` | `{ roomId }` | Join a Socket.io room (must be session-authorized) |
| `leaveRoom` | `{ roomId }` | Leave a Socket.io room |
| `codeChange` | `{ roomId, fileId, content }` | Broadcast code edit to room |

### Room Events (server → client)

| Event | Payload | Description |
|-------|---------|-------------|
| `codeChange` | `{ fileId, content }` | Received edit from another user |
| `fileCreated` | full file object | A new DB file was created |
| `fileDeleted` | `{ fileId }` | A DB file was deleted |
| `fsChange` | `{ path }` | A workspace filesystem path changed |
| `execStart` | `{ roomId, processId, pid, command }` | Terminal process started |
| `execOutput` | `{ roomId, processId, type, data }` | Terminal output chunk |
| `execExit` | `{ roomId, processId, code, signal }` | Terminal process exited |

---

## 10. Non-Functional Requirements

### Performance
- Monaco Editor renders files of any size via virtual scrolling
- Socket.io codeChange events sent on every keystroke — debounce recommended on the client for very fast typists
- Workspace file list supports recursive directory walk; should be limited for very large workspaces
- Archiver ZIP creates streams on the fly — no full zip held in memory
- LONGTEXT in MySQL supports files up to 4 GB; practical limit should be set ~5 MB for editor files

### Scalability
- Current session store is in-memory (default express-session) — must be replaced with Redis for multi-instance
- `runningProcesses` Map is in-memory — processes lost on server restart; acceptable for dev use
- Share links are in-memory — reset on restart; use Redis or DB for persistence in production

### Availability
- Server runs on port 5003 (configurable via env)
- Workspaces root configurable via `LIVE_WORKSPACES_ROOT` env variable
- Nodemon used in development for auto-restart on code changes

### Maintainability
- Backend is fully ESM (`import`/`export`) — consistent with modern Node.js
- Routes split by domain: `auth.js`, `rooms.js`, `ai.js`
- Utility functions isolated: `roomGenerator.js` (ID/PIN validation), `middleware/auth.js` (`isAuthenticated`)

---

## 11. Security Requirements

### Authentication & Authorization
- All session cookies use `httpOnly` flag (implicit via express-session)
- Session secret must be loaded from environment variable — never hardcoded in production
- Socket.io connections require authenticated session; rejected with error if not authenticated
- Room operations additionally verify `session.authorizedRooms[roomId]` to prevent unauthorized room access

### Password Security
- Passwords hashed with bcryptjs (10 rounds) — never stored in plaintext
- OAuth users have `password = null` — local login blocked for those accounts

### Input Validation
- Room ID validated: exactly 6 alphanumeric characters
- PIN validated: exactly 6 digits
- Filesystem paths validated against workspace root with `path.resolve()` — path traversal returns 400
- Workspace root deletion explicitly blocked

### Command Execution Safety
- Regex-based blocklist prevents the most dangerous shell commands (`rm -rf`, `sudo`, `shutdown`, `nc -e`, etc.)
- Commands run inside the room's workspace directory as CWD
- Process ownership verified before kill: only the room and owner can kill a process

### Rate Limiting
- `/api/rooms/join`: 10 attempts per 15 minutes per IP (express-rate-limit)
- Groq API calls are proxied — client never sees the API key

### Network
- CORS explicitly locked to `http://localhost:5173` with `credentials: true`
- Production deployment must update CORS origin to the actual domain
- Environment variables (API keys, secrets) loaded from `.env` — never committed

---

## 12. Future Roadmap

| Feature | Priority | Notes |
|---------|----------|-------|
| Operational Transform (OT) or CRDT for true conflict-free editing | P1 | Current model: last write wins per codeChange event |
| Cursor presence — show other users' cursors in Monaco | P1 | Socket.io broadcast of cursor position per user |
| Per-room chat sidebar | P1 | Text messaging within a room without leaving the editor |
| Persistent share links (Redis or DB-backed) | P2 | Currently lost on server restart |
| Redis session store | P2 | Required for multi-instance deployment |
| Room history & replay | P2 | Record and replay editing sessions |
| Docker-based execution sandbox | P2 | Replace raw shell execution with isolated containers |
| File rename via API | P2 | Currently can only rename via AI agent action |
| Room expiry / cleanup | P2 | Auto-delete rooms after inactivity threshold |
| Trash recovery UI | P3 | Browse and restore soft-deleted files from `.trash/` |
| User avatars | P3 | `avatar_url` stored but not yet displayed in editor UI |
| Monaco collaborative extensions | P3 | `y-monaco` + Yjs CRDT for production-grade collaboration |
| Language server protocol (LSP) support | P3 | Full IDE-level IntelliSense per language |

---

*This document reflects the state of the Live codebase as of March 12, 2026. It should be updated as new features are shipped.*
