<p align="center">
  <img src="docs/logo.svg" alt="Live Editor logo" width="96" height="96" />
</p>

<h1 align="center">Live Editor</h1>

<p align="center"><strong>Code together, live.</strong></p>

A real-time collaborative code editor that runs in the browser. Multiple people can join a PIN-protected room and write code together, with changes syncing live for everyone in the room.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-Realtime-010101?logo=socket.io&logoColor=white)
![Monaco](https://img.shields.io/badge/Monaco-Editor-007ACC?logo=visualstudiocode&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-Database-4479A1?logo=mysql&logoColor=white)
![License](https://img.shields.io/badge/License-ISC-blue)

![Live Editor](docs/screenshot.png)

This was my first project, built while learning full-stack development.

## Features

- **Real-time collaborative editing** with Socket.io — every keystroke syncs to all room members instantly
- **Monaco editor** (the editor behind VS Code) with syntax highlighting, code completion and minimap, bundled locally so it works without a CDN
- **PIN-protected rooms** — create a room, share the room ID and 6-digit PIN, start coding together
- **File and folder tree** inside each room, with create, rename, move, delete and upload support
- **Live preview** panel for web projects, plus a built-in compiler/run view
- **Authentication** — email/password (bcrypt hashed), Google and GitHub login via Passport, with rate limiting on auth routes
- **AI assistant panel** powered by Groq, with file context
- **Google Drive upload** integration
- **Presence and typing indicators** — see who is in the room and who is typing

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[React + Monaco Editor]
    end
    subgraph Server
        API[Express REST API]
        WS[Socket.io Server]
        AUTH[Passport Auth]
        AI[Groq AI Service]
    end
    DB[(MySQL)]

    UI -- "REST: auth, rooms, files" --> API
    UI -- "WebSocket: code sync, presence, typing" --> WS
    API --> AUTH
    API --> DB
    WS --> DB
    API --> AI
```

- The **frontend** (React + Vite) renders the Monaco editor, file explorer, preview and AI panel.
- The **backend** (Node.js + Express) exposes REST APIs for auth, rooms, files, folders, uploads and Drive.
- **Socket.io** handles the real-time layer: joining rooms, broadcasting code changes, presence and typing events.
- **MySQL** stores users, rooms, files and folders.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Monaco Editor, Socket.io client, Lucide icons |
| Backend | Node.js, Express, Socket.io, Passport (local, Google, GitHub) |
| Database | MySQL (mysql2, connection pool) |
| Security | bcrypt password hashing, express-rate-limit, env-based secrets |
| AI | Groq API |

## Project Structure

```
Live-Editor/
├── backend/
│   ├── config/        # Passport authentication setup
│   ├── middleware/    # Auth middleware
│   ├── models/        # Database models
│   ├── routes/        # API routes (auth, rooms, AI, uploads, Drive)
│   ├── scripts/       # One-off database setup/migration scripts
│   ├── services/      # Upload service
│   ├── utils/         # File tools, room generator
│   ├── db.js          # MySQL connection pool
│   ├── index.js       # Server entry point
│   └── schema.sql     # Database schema
├── docs/
│   ├── screenshot.png # Editor screenshot
│   └── PRD.md         # Product requirements document
└── frontend/
    └── real-time-editor/
        └── src/
            ├── components/  # Editor, login, rooms, file tree, AI panel, preview
            ├── config.js      # API base URL (VITE_API_URL)
            ├── monacoSetup.js # Local Monaco bundle + workers
            └── App.jsx
```

## Getting Started

### Prerequisites

- Node.js 18 or newer
- MySQL server running locally

### 1. Database

Create the database and tables:

```bash
mysql -u root -p < backend/schema.sql
```

### 2. Backend

Create a `.env` file in the project root (see `.env.example`):

```env
PORT=5003
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=code_editor_db
SESSION_SECRET=any_long_random_string
FRONTEND_URL=http://localhost:4000
GROQ_API_KEY=your_groq_api_key
```

Then install and start:

```bash
npm install
npm start
```

The backend runs on `http://localhost:5003`.

### 3. Frontend

```bash
cd frontend/real-time-editor
npm install
npm run dev
```

The frontend runs on the Vite dev URL shown in the terminal. If your backend runs somewhere other than `http://localhost:5003`, set `VITE_API_URL` in `frontend/real-time-editor/.env`.

## Notes

- Google/GitHub login needs your own OAuth client credentials configured in `backend/config/passport.js`.
- The AI assistant needs a Groq API key; without one, the editor and rooms still work.

## Roadmap

- Operational-transform / CRDT based conflict resolution for simultaneous edits
- Cursor positions and selections of other users shown live in the editor
- Room chat and code comments
- One-click deploy with a hosted demo
- Automated tests for the API and socket events

## Author

**Ansari Adeen** — [GitHub](https://github.com/Adeen469)

## License

ISC
