import express from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import { ensureDir, getUploadsDir } from "../utils/fileTools.js";
import { saveUploadedFiles, createFolder, listUploadedFiles, deleteFile } from "../services/uploadService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const router = express.Router();

// Configure multer for file uploads
const uploadsDir = getUploadsDir();
await ensureDir(uploadsDir);

const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const tempDir = path.join(uploadsDir, "temp");
    await ensureDir(tempDir);
    cb(null, tempDir);
  },
  filename: (req, file, cb) => {
    const safe = `${Date.now()}-${file.originalname.replace(/[<>:"|?*]/g, "_")}`;
    cb(null, safe);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit
});

// ── Upload files ──
router.post("/upload", upload.any(), async (req, res) => {
  try {
    const { roomId } = req.body;
    const files = req.files || [];

    if (files.length === 0) {
      return res.status(400).json({ error: "No files uploaded" });
    }

    const result = await saveUploadedFiles(files, roomId);

    res.json({
      success: true,
      uploadId: result.uploadId,
      files: result.files,
      totalSize: result.totalSize,
      count: result.count,
      message: `Successfully uploaded ${result.count} file(s)`
    });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: err.message || "Upload failed" });
  }
});

// ── Create folder ──
router.post("/create-folder", async (req, res) => {
  try {
    const { folderName, parentPath, roomId } = req.body;

    if (!folderName || !folderName.trim()) {
      return res.status(400).json({ error: "Folder name is required" });
    }

    const parent = parentPath || path.join(getUploadsDir(), roomId || "shared");
    await ensureDir(parent);

    const folder = await createFolder(folderName, parent);

    res.json({
      success: true,
      folder,
      message: `Folder "${folderName}" created successfully`
    });
  } catch (err) {
    console.error("Create folder error:", err);
    res.status(500).json({ error: err.message || "Failed to create folder" });
  }
});

// ── List files in directory ──
router.get("/list", async (req, res) => {
  try {
    const { roomId, uploadId } = req.query;

    let listPath;
    if (uploadId) {
      listPath = path.join(getUploadsDir(), roomId || "shared", uploadId);
    } else {
      listPath = path.join(getUploadsDir(), roomId || "shared");
    }

    await ensureDir(listPath);
    const items = await listUploadedFiles(listPath);

    res.json({
      success: true,
      items,
      count: items.length,
      path: listPath
    });
  } catch (err) {
    console.error("List error:", err);
    res.status(500).json({ error: err.message || "Failed to list files" });
  }
});

// ── Delete file or folder ──
router.delete("/delete", async (req, res) => {
  try {
    const { filePath } = req.body;

    if (!filePath) {
      return res.status(400).json({ error: "File path is required" });
    }

    const success = await deleteFile(filePath);

    if (success) {
      res.json({
        success: true,
        message: "File/folder deleted successfully"
      });
    } else {
      res.status(500).json({ error: "Failed to delete file" });
    }
  } catch (err) {
    console.error("Delete error:", err);
    res.status(500).json({ error: err.message || "Delete failed" });
  }
});

export default router;
