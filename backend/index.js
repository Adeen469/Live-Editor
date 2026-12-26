import aiRoutes from "./routes/ai.js";
import googleDriveRoutes from "./routes/googleDrive.js";
import uploadsRoutes from "./routes/uploads.js";
import express from "express";
import http from "http";
import { Server } from "socket.io";
import path from "path";
import cors from "cors";
import bodyParser from "body-parser";
import pool from "./db.js";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import session from 'express-session';
import passport from './config/passport.js';
import authRoutes from './routes/auth.js';
import roomRoutes from './routes/rooms.js';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import { spawn } from 'child_process';
import os from 'os';
import multer from 'multer';
import archiver from 'archiver';

const app = express();
const server = http.createServer(app);

const dbFileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 250 * 1024 * 1024 },
});


app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:4000", // Restrict origin for credentials
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
}));
app.use(bodyParser.json({ limit: "100mb" }));
app.use(bodyParser.urlencoded({ extended: true, limit: "100mb" }));
app.use("/api/ai", aiRoutes);
app.use("/api/drive", googleDriveRoutes);
app.use("/api/uploads", uploadsRoutes);

// Create session middleware instance for reuse
const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET || 'dev-only-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,
    maxAge: 24 * 60 * 60 * 1000
  }
});

// Session Config
app.use(sessionMiddleware);

// Passport Config
app.use(passport.initialize());
app.use(passport.session());

// Auth Routes
app.use('/api/auth', authRoutes); // NOTE: Google callback is /api/auth/google/callback, so this matches perfectly.
// GitHub callback is /auth/github/callback. We need to mount that separately or adjust.
// The user provided http://localhost:5003/auth/github/callback
// So we should mount the github callback route at /auth/github/callback or handle it in specific separate middleware? 
// Actually, if we mount at /api/auth, then the path is /api/auth/github/callback.
// But user said http://localhost:5003/auth/github/callback.
// So I will mount a separate router or adjust the prefix.

// Let's mount generic auth routes at /api/auth
// And specific overrides if needed.
// IMPORTANT: The existing authRoutes defines /github/callback.
// If mounted at /api/auth, it becomes /api/auth/github/callback.
// The user settings for GitHub are /auth/github/callback.
// I will add a specific route for GitHub callback outside /api/auth or mount authRoutes at /auth as well?
// Better: Mount authRoutes at /api/auth for consistency with others, AND explicitly handle the GitHub callback matching the user setting.

app.use('/auth', authRoutes); // This covers /auth/github/callback
app.use('/api/auth', authRoutes); // This covers /api/auth/google/callback

// Room Routes with rate limiting
const roomJoinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 join attempts per 15 minutes
  message: { error: 'Too many join attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/rooms/join', roomJoinLimiter);
app.use('/api/rooms', roomRoutes);

const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:4000",
    credentials: true
  },
});

// Track running processes: Map<processId, { proc, roomId, ownerUserId }>
const runningProcesses = new Map();

// Socket.io Authentication Middleware - Share session with Socket.io
io.engine.use((req, res, next) => {
  sessionMiddleware(req, res, next);
});

// Verify authentication before allowing socket connection
io.use((socket, next) => {
  const req = socket.request;

  // Check if user is authenticated via Passport
  if (req.session && req.session.passport && req.session.passport.user) {
    // User is authenticated
    socket.userId = req.session.passport.user;
    console.log(`Socket connected: userId=${socket.userId}, socketId=${socket.id}`);
    next();
  } else {
    // Not authenticated
    console.log('Socket connection rejected: Not authenticated');
    next(new Error('Authentication required. Please log in.'));
  }
});

// --- Helper Functions ---

// Ensure room exists (for backward compatibility or API direct calls)
async function ensureRoomExists(roomId) {
  try {
    const [rows] = await pool.query("SELECT * FROM rooms WHERE room_id = ?", [roomId]);
    if (rows.length === 0) {
      // Create room with default settings (no PIN, created by system)
      await pool.query(
        "INSERT INTO rooms (room_id, created_by, created_at) VALUES (?, NULL, NOW())",
        [roomId]
      );
      console.log(`Room ${roomId} auto-created`);
    }
  } catch (err) {
    console.error("Error ensuring room exists:", err);
    throw err;
  }
}

// --- API Routes ---

// --- IDE / Workspace helpers ---
const WORKSPACES_ROOT = process.env.LIVE_WORKSPACES_ROOT || path.join(__dirname, '../workspaces');
function getWorkspacePath(roomId) {
  return path.join(WORKSPACES_ROOT, String(roomId));
}

function ensureWorkspaceExists(roomId) {
  const p = getWorkspacePath(roomId);
  if (!fs.existsSync(p)) {
    fs.mkdirSync(p, { recursive: true });
  }
  return p;
}

// Simple path sanitizer to keep operations inside workspace
function resolveInWorkspace(roomId, relPath = "") {
  const workspace = getWorkspacePath(roomId);
  const resolved = path.resolve(workspace, relPath || "");
  if (!resolved.startsWith(path.resolve(workspace))) {
    throw new Error("Path traversal detected");
  }
  return resolved;
}

// Execute a shell command inside the room's workspace and stream output over socket.io
app.post('/api/ide/exec', async (req, res) => {
  const { roomId, command } = req.body;
  if (!roomId || !command) return res.status(400).json({ error: 'Missing roomId or command' });

  // Basic auth/authorization: require session and room authorization
  if (!req.session || !req.session.passport || !req.session.passport.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const isAuthorized = req.session.authorizedRooms?.[roomId];
  if (!isAuthorized) return res.status(403).json({ error: 'Forbidden: not authorized for this room' });

  // Basic safety: reject obviously dangerous commands
  const dangerous = /(\brm\s+-rf\b|\bsudo\b|\bshutdown\b|\breboot\b|\b:>\b|\b>&\b|\bnc\s+-e\b|\bcurl\s+http\b|\bwget\s+http\b)/i;
  if (dangerous.test(command)) {
    return res.status(400).json({ error: 'Command rejected for safety' });
  }

  try {
    const workspace = ensureWorkspaceExists(roomId);

    // Spawn the command in a shell so that complex commands work
    const proc = spawn(command, { shell: true, cwd: workspace, env: process.env });

    // create a simple process id
    const processId = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    runningProcesses.set(processId, { proc, roomId, ownerUserId: req.session.passport.user });

    // Notify clients that a process started
    io.to(roomId).emit('execStart', { roomId, processId, pid: proc.pid, command });

    // Immediately respond with process id
    res.json({ success: true, message: 'Process started', processId });

    proc.stdout.on('data', (chunk) => {
      const data = chunk.toString();
      io.to(roomId).emit('execOutput', { roomId, processId, type: 'stdout', data });
    });

    proc.stderr.on('data', (chunk) => {
      const data = chunk.toString();
      io.to(roomId).emit('execOutput', { roomId, processId, type: 'stderr', data });
    });

    proc.on('error', (err) => {
      io.to(roomId).emit('execOutput', { roomId, processId, type: 'stderr', data: err.message });
    });

    proc.on('close', (code, signal) => {
      io.to(roomId).emit('execOutput', { roomId, processId, type: 'done', code, signal });
      io.to(roomId).emit('execExit', { roomId, processId, code, signal });
      runningProcesses.delete(processId);
    });
  } catch (err) {
    console.error('Exec error:', err);
    return res.status(500).json({ error: 'Failed to start process' });
  }
});

// Kill a running process
app.post('/api/ide/kill', async (req, res) => {
  const { roomId, processId } = req.body;
  if (!roomId || !processId) return res.status(400).json({ error: 'Missing roomId or processId' });
  if (!req.session || !req.session.passport || !req.session.passport.user) return res.status(401).json({ error: 'Unauthorized' });
  const entry = runningProcesses.get(processId);
  if (!entry) return res.status(404).json({ error: 'Process not found' });
  if (String(entry.roomId) !== String(roomId)) return res.status(403).json({ error: 'Process does not belong to room' });
  try {
    entry.proc.kill();
    io.to(roomId).emit('execOutput', { roomId, processId, type: 'stderr', data: '\n[process killed]\n' });
    runningProcesses.delete(processId);
    res.json({ success: true });
  } catch (err) {
    console.error('Kill error:', err);
    res.status(500).json({ error: 'Failed to kill process' });
  }
});

// Create directory
app.post('/api/fs/:roomId/mkdir', async (req, res) => {
  const { roomId } = req.params;
  const { path: relPath } = req.body;
  try {
    ensureRoomExists(roomId);
    const p = resolveInWorkspace(roomId, relPath || '');
    if (fs.existsSync(p)) return res.status(409).json({ error: 'Already exists' });
    fs.mkdirSync(p, { recursive: true });
    io.to(roomId).emit('fsChange', { path: relPath });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create folder' });
  }
});

// Delete file or folder
app.delete('/api/fs/:roomId/delete', async (req, res) => {
  const { roomId } = req.params;
  const { path: relPath } = req.body || {};
  try {
    ensureRoomExists(roomId);
    const p = resolveInWorkspace(roomId, relPath || '');
    // Prevent deleting the workspace root
    const workspace = getWorkspacePath(roomId);
    if (path.resolve(p) === path.resolve(workspace)) return res.status(400).json({ error: 'Cannot delete workspace root' });

    if (!fs.existsSync(p)) return res.status(404).json({ error: 'Not found' });

    // Move to .trash/<timestamp>/<original-path>
    const trashRoot = path.join(workspace, '.trash');
    if (!fs.existsSync(trashRoot)) fs.mkdirSync(trashRoot, { recursive: true });
    const ts = Date.now();
    const target = path.join(trashRoot, String(ts), relPath || path.basename(p));
    const targetDir = path.dirname(target);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
    fs.renameSync(p, target);
    io.to(roomId).emit('fsChange', { path: relPath });
    res.json({ success: true, trashPath: target.replace(workspace + path.sep, '') });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete' });
  }
});

// Filesystem endpoints (simple) - list, read, write
app.get('/api/fs/:roomId/list', async (req, res) => {
  const { roomId } = req.params;
  try {
    ensureRoomExists(roomId);
    ensureWorkspaceExists(roomId);
    const baseRel = req.query.path || '';
    const dir = resolveInWorkspace(roomId, baseRel);
    const recursive = req.query.recursive === 'true' || req.query.recursive === '1';

    if (!recursive) {
      const items = fs.readdirSync(dir, { withFileTypes: true }).map(d => ({ path: path.posix.join(baseRel, d.name).replace(/\\\\/g, '/'), name: d.name, isDirectory: d.isDirectory() }));
      return res.json(items);
    }

    // recursive walk
    const results = [];
    function walk(currentDir, relBase) {
      const entries = fs.readdirSync(currentDir, { withFileTypes: true });
      for (const e of entries) {
        const relPath = path.posix.join(relBase, e.name).replace(/\\\\/g, '/');
        const full = path.join(currentDir, e.name);
        if (e.isDirectory()) {
          results.push({ path: relPath, name: e.name, isDirectory: true });
          walk(full, relPath);
        } else {
          results.push({ path: relPath, name: e.name, isDirectory: false });
        }
      }
    }

    walk(dir, baseRel ? baseRel.replace(/\\\\/g, '/') : '');
    res.json(results);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to list directory' });
  }
});

app.post('/api/fs/:roomId/read', async (req, res) => {
  const { roomId } = req.params;
  const { path: relPath } = req.body;
  try {
    ensureRoomExists(roomId);
    const p = resolveInWorkspace(roomId, relPath || '');
    const content = fs.readFileSync(p, 'utf8');
    res.json({ content });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to read file' });
  }
});

app.post('/api/fs/:roomId/write', async (req, res) => {
  const { roomId } = req.params;
  const { path: relPath, content } = req.body;
  try {
    ensureRoomExists(roomId);
    const p = resolveInWorkspace(roomId, relPath || '');
    fs.writeFileSync(p, content || '', 'utf8');
    io.to(roomId).emit('fsChange', { path: relPath });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to write file' });
  }
});

// Upload multiple files (supports directory uploads via relative paths)
const upload = multer({ dest: os.tmpdir() });
app.post('/api/fs/:roomId/upload', upload.any(), async (req, res) => {
  const { roomId } = req.params;
  try {
    ensureRoomExists(roomId);
    const workspace = ensureWorkspaceExists(roomId);

    // req.files contain uploaded files; each file.fieldname may be unique (file0, file1)
    for (const f of req.files) {
      const relKey = `path_${f.fieldname}`;
      const relPath = req.body[relKey] || f.originalname;
      const dest = resolveInWorkspace(roomId, relPath);
      // ensure dest directory
      const dir = path.dirname(dest);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      // move from temp to dest
      fs.renameSync(f.path, dest);
    }

    io.to(roomId).emit('fsChange', { path: '' });
    res.json({ success: true });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Download file or folder (folder -> zip)
app.get('/api/fs/:roomId/download', async (req, res) => {
  const { roomId } = req.params;
  const rel = req.query.path || '';
  try {
    ensureRoomExists(roomId);
    const p = resolveInWorkspace(roomId, rel);
    if (!fs.existsSync(p)) return res.status(404).send('Not found');
    const stat = fs.statSync(p);
    if (stat.isDirectory()) {
      // zip on the fly
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${path.basename(rel || 'workspace')}.zip"`);
      const archive = archiver('zip', { zlib: { level: 6 } });
      archive.directory(p, false);
      archive.pipe(res);
      await archive.finalize();
    } else {
      res.download(p);
    }
  } catch (err) {
    console.error('Download error:', err);
    res.status(500).send('Download failed');
  }
});

// Simple in-memory share links: Map<token, {roomId, path, expires}>
const shareLinks = new Map();
function makeToken() { return Math.random().toString(36).slice(2, 10); }

// Create a share link for a path
app.post('/api/fs/:roomId/share', async (req, res) => {
  const { roomId } = req.params;
  const { path: relPath, expiresInSec } = req.body;
  if (!relPath) return res.status(400).json({ error: 'Missing path' });
  const token = makeToken();
  const expires = expiresInSec ? Date.now() + expiresInSec * 1000 : null;
  shareLinks.set(token, { roomId, path: relPath, expires });
  res.json({ token, url: `/api/share/${token}` });
});

// Create a share link for a DB file
app.post('/api/files/:fileId/share', async (req, res) => {
  const { fileId } = req.params;
  const { expiresInSec } = req.body;
  try {
    const [rows] = await pool.query('SELECT room_id, filename FROM files WHERE file_id = ?', [fileId]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    const roomId = rows[0].room_id;
    const token = makeToken();
    const expires = expiresInSec ? Date.now() + expiresInSec * 1000 : null;
    shareLinks.set(token, { type: 'db', roomId, fileId, expires });
    res.json({ token, url: `/api/share/${token}` });
  } catch (err) {
    console.error('DB share error:', err);
    res.status(500).json({ error: 'Failed' });
  }
});

// Serve shared content
app.get('/api/share/:token', async (req, res) => {
  const { token } = req.params;
  const info = shareLinks.get(token);
  if (!info) return res.status(404).send('Not found');
  if (info.expires && Date.now() > info.expires) { shareLinks.delete(token); return res.status(410).send('Expired'); }
  try {
    if (info.type === 'db') {
      const [rows] = await pool.query('SELECT filename, content FROM files WHERE file_id = ?', [info.fileId]);
      if (rows.length === 0) return res.status(404).send('Not found');
      const { filename, content } = rows[0];
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(content || '');
      return;
    }

    const p = resolveInWorkspace(info.roomId, info.path);
    if (!fs.existsSync(p)) return res.status(404).send('Not found');
    const stat = fs.statSync(p);
    if (stat.isDirectory()) {
      // return listing
      const entries = fs.readdirSync(p, { withFileTypes: true }).map(d => ({ name: d.name, isDirectory: d.isDirectory() }));
      res.json({ path: info.path, entries });
    } else {
      res.download(p);
    }
  } catch (err) {
    console.error('Share serve error:', err);
    res.status(500).send('Failed');
  }
});


// Get all files for a room
app.get("/api/files/:roomId", async (req, res) => {
  const { roomId } = req.params;
  try {
    // Check if room exists (rooms must be created via API now)
    const [rooms] = await pool.query("SELECT * FROM rooms WHERE room_id = ?", [roomId]);
    if (rooms.length === 0) {
      return res.status(404).json({ error: "Room not found" });
    }

    const [files] = await pool.query("SELECT * FROM files WHERE room_id = ? ORDER BY created_at ASC", [roomId]);
    res.json(files);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Download a DB-backed file by fileId
app.get('/api/files/:fileId/download', async (req, res) => {
  const { fileId } = req.params;
  try {
    const [rows] = await pool.query('SELECT filename, content FROM files WHERE file_id = ?', [fileId]);
    if (rows.length === 0) return res.status(404).send('Not found');
    const { filename, content } = rows[0];
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(content || '');
  } catch (err) {
    console.error('DB file download error:', err);
    res.status(500).send('Failed');
  }
});

// Create a new file
app.post("/api/files", async (req, res) => {
  const { roomId, filename, content } = req.body;
  if (!roomId || !filename) {
    return res.status(400).json({ error: "Missing roomId or filename" });
  }
  try {
    await ensureRoomExists(roomId);
    const [result] = await pool.query(
      "INSERT INTO files (room_id, filename, content) VALUES (?, ?, ?)",
      [roomId, filename, content || ""]
    );
    const newFile = {
      file_id: result.insertId,
      room_id: roomId,
      filename,
      content: content || "",
      created_at: new Date(),
      updated_at: new Date()
    };

    // Notify room about new file
    io.to(roomId).emit("fileCreated", newFile);

    res.status(201).json(newFile);
  } catch (err) {
    console.error(err);
    if (err.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: "File already exists in this room" });
    } else {
      res.status(500).json({ error: "Server error" });
    }
  }
});

app.post("/api/files/upload", dbFileUpload.single("file"), async (req, res) => {
  const { roomId, filename, folder_id } = req.body;
  const uploadedFile = req.file;

  if (!roomId || !filename || !uploadedFile) {
    return res.status(400).json({ error: "Missing roomId, filename, or file" });
  }

  try {
    await ensureRoomExists(roomId);
    const content = uploadedFile.buffer.toString("utf8");
    const [result] = await pool.query(
      "INSERT INTO files (room_id, filename, content, folder_id) VALUES (?, ?, ?, ?)",
      [roomId, filename, content, folder_id || null]
    );

    const newFile = {
      file_id: result.insertId,
      room_id: roomId,
      filename,
      content,
      folder_id: folder_id || null,
      created_at: new Date(),
      updated_at: new Date()
    };

    io.to(roomId).emit("fileCreated", newFile);
    res.status(201).json(newFile);
  } catch (err) {
    console.error(err);
    if (err.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: "File already exists in this room" });
    } else {
      res.status(500).json({ error: "Server error" });
    }
  }
});

// Update file content (Can be used for manual save, though sockets handle real-time)
app.put("/api/files/:fileId", async (req, res) => {
  const { fileId } = req.params;
  const { content } = req.body;
  try {
    await pool.query("UPDATE files SET content = ? WHERE file_id = ?", [content, fileId]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Rename file
app.put("/api/files/:fileId/rename", async (req, res) => {
  const { fileId } = req.params;
  const { newFilename } = req.body;
  try {
    const [rows] = await pool.query("SELECT room_id FROM files WHERE file_id = ?", [fileId]);
    if (rows.length > 0) {
      const { room_id } = rows[0];
      await pool.query("UPDATE files SET filename = ? WHERE file_id = ?", [newFilename, fileId]);

      io.to(room_id).emit("fileRenamed", { fileId: parseInt(fileId), newFilename });
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "File not found" });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Delete a file
app.delete("/api/files/:fileId", async (req, res) => {
  const { fileId } = req.params;
  try {
    // Get room_id before deleting to notify room
    const [rows] = await pool.query("SELECT room_id FROM files WHERE file_id = ?", [fileId]);
    if (rows.length > 0) {
      const { room_id } = rows[0];

      // Check if it's the last file in the room
      const [countResult] = await pool.query("SELECT COUNT(*) as count FROM files WHERE room_id = ?", [room_id]);
      if (countResult[0].count <= 1) {
        return res.status(400).json({ error: "Cannot delete the last file in the room" });
      }

      await pool.query("DELETE FROM files WHERE file_id = ?", [fileId]);

      // Notify room
      io.to(room_id).emit("fileDeleted", fileId);

      res.json({ success: true });
    } else {
      res.status(404).json({ error: "File not found" });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// --- Folder API Routes ---

// Get all folders for a room
app.get("/api/folders/:roomId", async (req, res) => {
  const { roomId } = req.params;
  try {
    // Check if room exists (match /api/files/:roomId logic)
    const [rooms] = await pool.query("SELECT * FROM rooms WHERE room_id = ?", [roomId]);
    if (rooms.length === 0) {
      return res.status(404).json({ error: "Room not found" });
    }
    const [folders] = await pool.query("SELECT * FROM folders WHERE room_id = ? ORDER BY created_at ASC", [roomId]);
    res.json(folders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Create a new folder
app.post("/api/folders", async (req, res) => {
  const { roomId, folderName, parentFolderId } = req.body;
  if (!roomId || !folderName) {
    return res.status(400).json({ error: "Missing roomId or folderName" });
  }
  try {
    await ensureRoomExists(roomId);
    const [result] = await pool.query(
      "INSERT INTO folders (room_id, folder_name, parent_folder_id) VALUES (?, ?, ?)",
      [roomId, folderName, parentFolderId || null]
    );
    const newFolder = {
      folder_id: result.insertId,
      room_id: roomId,
      folder_name: folderName,
      parent_folder_id: parentFolderId || null,
      created_at: new Date(),
      updated_at: new Date()
    };

    io.to(roomId).emit("folderCreated", newFolder);

    res.status(201).json(newFolder);
  } catch (err) {
    console.error(err);
    if (err.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: "Folder already exists in this location" });
    } else {
      res.status(500).json({ error: "Server error" });
    }
  }
});

// Rename folder
app.put("/api/folders/:folderId/rename", async (req, res) => {
  const { folderId } = req.params;
  const { newFolderName } = req.body;
  try {
    const [rows] = await pool.query("SELECT room_id FROM folders WHERE folder_id = ?", [folderId]);
    if (rows.length > 0) {
      const { room_id } = rows[0];
      await pool.query("UPDATE folders SET folder_name = ? WHERE folder_id = ?", [newFolderName, folderId]);

      io.to(room_id).emit("folderRenamed", { folderId: parseInt(folderId), newFolderName });
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Folder not found" });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Delete folder
app.delete("/api/folders/:folderId", async (req, res) => {
  const { folderId } = req.params;
  try {
    const [rows] = await pool.query("SELECT room_id FROM folders WHERE folder_id = ?", [folderId]);
    if (rows.length > 0) {
      const { room_id } = rows[0];

      // Delete all files in this folder recursively
      await pool.query("DELETE FROM files WHERE folder_id = ?", [folderId]);

      // Delete subfolders
      await pool.query("DELETE FROM folders WHERE parent_folder_id = ?", [folderId]);

      // Delete the folder itself
      await pool.query("DELETE FROM folders WHERE folder_id = ?", [folderId]);

      io.to(room_id).emit("folderDeleted", folderId);

      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Folder not found" });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Move file to folder
app.put("/api/files/:fileId/move", async (req, res) => {
  const { fileId } = req.params;
  const { newFolderId } = req.body;
  try {
    const [rows] = await pool.query("SELECT room_id FROM files WHERE file_id = ?", [fileId]);
    if (rows.length > 0) {
      const { room_id } = rows[0];
      await pool.query("UPDATE files SET folder_id = ? WHERE file_id = ?", [newFolderId || null, fileId]);

      io.to(room_id).emit("fileMoved", { fileId: parseInt(fileId), newFolderId });
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "File not found" });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// --- Socket Logic ---

// Map<roomId, Map<socketId, userName>>
const rooms = new Map();

io.on("connection", (socket) => {
  console.log("User Connected:", socket.id, "UserID:", socket.userId);

  let currentRoom = null;

  // User joins a room
  socket.on("join", async ({ roomId, userName }) => {
    try {
      // Reload session to get latest authorizedRooms (they may have been added after socket connected)
      socket.request.session.reload((err) => {
        if (err) {
          console.error('Session reload error:', err);
          socket.emit("error", { message: "Session error. Please try again." });
          return;
        }

        // CRITICAL SECURITY CHECK: Verify user has HTTP-level authorization for this room
        const isAuthorized = socket.request.session.authorizedRooms?.[roomId];

        if (!isAuthorized) {
          console.log(`Unauthorized socket join attempt for room ${roomId} by user ${socket.userId}`);
          socket.emit("error", {
            message: "Unauthorized: Please join the room via the proper flow first."
          });
          return;
        }

        // Continue with room join logic
        joinRoomLogic(roomId, userName);
      });

      async function joinRoomLogic(roomId, userName) {
        // Verify room exists in database
        const [roomRows] = await pool.query("SELECT * FROM rooms WHERE room_id = ?", [roomId]);
        if (roomRows.length === 0) {
          socket.emit("error", { message: "Room not found" });
          return;
        }

        currentRoom = roomId;

        if (!rooms.has(roomId)) {
          rooms.set(roomId, new Map());
        }

        rooms.get(roomId).set(socket.id, userName);

        // Emit updated users list
        io.to(roomId).emit(
          "userJoined",
          Array.from(rooms.get(roomId).values())
        );

        socket.join(roomId);
        console.log(`User ${socket.userId} (${userName}) joined room ${roomId}`);
      }
    } catch (err) {
      console.error("Error joining room:", err);
      socket.emit("error", { message: "Failed to join room" });
    }
  });

  // Code changes - Sync and Persist
  // Use a simple in-memory debounce map to avoid hammering the DB
  const dbUpdateTimeouts = new Map();

  socket.on("codeChange", async ({ roomId, fileId, code }) => {
    // Broadcast to others in the room immediately for real-time feel
    socket.to(roomId).emit("codeUpdate", { fileId, code });

    // Persist to DB (Debounced)
    if (fileId) {
      // Clear existing timeout for this file
      if (dbUpdateTimeouts.has(fileId)) {
        clearTimeout(dbUpdateTimeouts.get(fileId));
      }

      // Set new timeout (e.g., 2 seconds)
      const timeout = setTimeout(async () => {
        try {
          await pool.query("UPDATE files SET content = ? WHERE file_id = ?", [code, fileId]);
          // console.log(`File ${fileId} saved to DB.`);
          dbUpdateTimeouts.delete(fileId);
        } catch (err) {
          console.error("Error saving code to DB:", err);
        }
      }, 2000);

      dbUpdateTimeouts.set(fileId, timeout);
    }
  });

  // Typing indicator
  socket.on("typing", ({ roomId, userName }) => {
    socket.to(roomId).emit("userTyping", userName);
  });

  // Language change - now per file, but for simplicity we can keep it global or just ignore
  // Ideally language is derived from filename extension
  socket.on("languageChange", ({ roomId, language }) => {
    io.to(roomId).emit("languageUpdate", language);
  });

  // User leaves room
  socket.on("leaveRoom", () => {
    if (currentRoom && rooms.has(currentRoom)) {
      rooms.get(currentRoom).delete(socket.id);

      // Emit updated users list
      io.to(currentRoom).emit(
        "userJoined",
        Array.from(rooms.get(currentRoom).values())
      );

      socket.leave(currentRoom);

      // Delete room from memory if empty (DB persists it)
      if (rooms.get(currentRoom).size === 0) {
        rooms.delete(currentRoom);
      }

      currentRoom = null;
    }
  });

  // On disconnect
  socket.on("disconnect", () => {
    if (currentRoom && rooms.has(currentRoom)) {
      rooms.get(currentRoom).delete(socket.id);

      io.to(currentRoom).emit(
        "userJoined",
        Array.from(rooms.get(currentRoom).values())
      );

      // Delete room from memory if empty
      if (rooms.get(currentRoom).size === 0) {
        rooms.delete(currentRoom);
      }
    }

    console.log("User Disconnected:", socket.id);
  });
});

// Serve frontend if available, otherwise just API
const frontendDist = path.join(__dirname, "../frontend/real-time-editor/dist");

if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get("/*", (req, res) => {
    const indexPath = path.join(frontendDist, "index.html");
    if (fs.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      res.status(404).send("Frontend not built. Run 'npm run build' in frontend directory.");
    }
  });
} else {
  console.log("Frontend dist not found. Running in API-only mode.");
  app.get("/", (req, res) => {
    res.send("Backend API is running. Use frontend dev server.");
  });
}

const port = process.env.PORT || 5003;
server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

