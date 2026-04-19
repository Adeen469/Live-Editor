import express from 'express';
import db from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// ═══════════════════════════════════════════
//  ROOM ROUTES
// ═══════════════════════════════════════════

// GET all rooms for logged-in user
router.get('/', requireAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM rooms WHERE created_by = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch rooms' });
  }
});

// POST create room
router.post('/', requireAuth, async (req, res) => {
  const { room_id, pin_hash } = req.body;
  try {
    await db.query(
      'INSERT INTO rooms (room_id, pin_hash, created_by) VALUES (?, ?, ?)',
      [room_id, pin_hash, req.user.id]
    );
    // Create a default file
    await db.query(
      'INSERT INTO files (room_id, filename, content, folder_id) VALUES (?, ?, ?, NULL)',
      [room_id, 'main.js', '// Start coding here\n']
    );
    res.json({ room_id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create room' });
  }
});

// POST join room (verify pin)
router.post('/join', requireAuth, async (req, res) => {
  const { room_id } = req.body;
  try {
    const [rows] = await db.query('SELECT * FROM rooms WHERE room_id = ?', [room_id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Room not found' });
    res.json({ room_id: rows[0].room_id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to join room' });
  }
});

// ═══════════════════════════════════════════
//  FILE ROUTES
// ═══════════════════════════════════════════

// GET all files in a room (with folder info)
router.get('/files/:roomId', requireAuth, async (req, res) => {
  try {
    const [files] = await db.query(
      `SELECT f.*, fo.name as folder_name
       FROM files f
       LEFT JOIN folders fo ON f.folder_id = fo.folder_id
       WHERE f.room_id = ?
       ORDER BY f.folder_id ASC, f.filename ASC`,
      [req.params.roomId]
    );
    res.json(files);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch files' });
  }
});

// POST create file
router.post('/files', requireAuth, async (req, res) => {
  const { roomId, filename, content = '', folder_id = null } = req.body;
  try {
    const [result] = await db.query(
      'INSERT INTO files (room_id, filename, content, folder_id) VALUES (?, ?, ?, ?)',
      [roomId, filename, content, folder_id || null]
    );
    const [rows] = await db.query('SELECT * FROM files WHERE file_id = ?', [result.insertId]);
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A file with this name already exists' });
    }
    res.status(500).json({ error: 'Failed to create file' });
  }
});

// PUT update file content (AI Agent + autosave)
router.put('/files/:fileId', requireAuth, async (req, res) => {
  const { fileId } = req.params;
  const { content } = req.body;
  try {
    await db.query('UPDATE files SET content = ? WHERE file_id = ?', [content, fileId]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update file' });
  }
});

// PUT rename file
router.put('/files/:fileId/rename', requireAuth, async (req, res) => {
  const { fileId } = req.params;
  const { newFilename } = req.body;
  try {
    await db.query('UPDATE files SET filename = ? WHERE file_id = ?', [newFilename, fileId]);
    const [rows] = await db.query('SELECT * FROM files WHERE file_id = ?', [fileId]);
    // Emit socket event for real-time sync
    req.app.get('io')?.emit('fileRenamed', { fileId: parseInt(fileId), newFilename });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to rename file' });
  }
});

// PUT move file to folder
router.put('/files/:fileId/move', requireAuth, async (req, res) => {
  const { fileId } = req.params;
  const { folder_id } = req.body; // null = move to root
  try {
    await db.query('UPDATE files SET folder_id = ? WHERE file_id = ?', [folder_id || null, fileId]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to move file' });
  }
});

// DELETE file
router.delete('/files/:fileId', requireAuth, async (req, res) => {
  try {
    await db.query('DELETE FROM files WHERE file_id = ?', [req.params.fileId]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

// ═══════════════════════════════════════════
//  FOLDER ROUTES
// ═══════════════════════════════════════════

// GET all folders in a room
router.get('/folders/:roomId', requireAuth, async (req, res) => {
  try {
    const [folders] = await db.query(
      'SELECT * FROM folders WHERE room_id = ? ORDER BY parent_folder_id ASC, name ASC',
      [req.params.roomId]
    );
    res.json(folders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch folders' });
  }
});

// POST create folder
router.post('/folders', requireAuth, async (req, res) => {
  const { roomId, name, parent_folder_id = null } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Folder name is required' });
  try {
    const [result] = await db.query(
      'INSERT INTO folders (room_id, name, parent_folder_id) VALUES (?, ?, ?)',
      [roomId, name.trim(), parent_folder_id || null]
    );
    const [rows] = await db.query('SELECT * FROM folders WHERE folder_id = ?', [result.insertId]);
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A folder with this name already exists here' });
    }
    res.status(500).json({ error: 'Failed to create folder' });
  }
});

// PUT rename folder
router.put('/folders/:folderId/rename', requireAuth, async (req, res) => {
  const { folderId } = req.params;
  const { newName } = req.body;
  if (!newName?.trim()) return res.status(400).json({ error: 'Folder name is required' });
  try {
    await db.query('UPDATE folders SET name = ? WHERE folder_id = ?', [newName.trim(), folderId]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to rename folder' });
  }
});

// PUT move folder (change parent)
router.put('/folders/:folderId/move', requireAuth, async (req, res) => {
  const { folderId } = req.params;
  const { parent_folder_id } = req.body;
  // Prevent moving folder into itself
  if (parseInt(folderId) === parseInt(parent_folder_id)) {
    return res.status(400).json({ error: 'Cannot move folder into itself' });
  }
  try {
    await db.query('UPDATE folders SET parent_folder_id = ? WHERE folder_id = ?', [parent_folder_id || null, folderId]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to move folder' });
  }
});

// DELETE folder (cascades to subfolders, files moved to root)
router.delete('/folders/:folderId', requireAuth, async (req, res) => {
  const { folderId } = req.params;
  try {
    // Move files in this folder to root
    await db.query('UPDATE files SET folder_id = NULL WHERE folder_id = ?', [folderId]);
    await db.query('DELETE FROM folders WHERE folder_id = ?', [folderId]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete folder' });
  }
});

export default router;