import express from "express";
import { google } from "googleapis";
import multer from "multer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// Initialize Google Drive API
const getDriveClient = (accessToken) => {
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });
  return google.drive({ version: "v3", auth });
};

// ── Upload file to Google Drive ──
router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    const { accessToken, folderId } = req.body;
    if (!accessToken || !req.file) {
      return res.status(400).json({ error: "Missing access token or file" });
    }

    const drive = getDriveClient(accessToken);
    const fileMetadata = {
      name: req.file.originalname,
      parents: folderId ? [folderId] : [],
    };

    const media = {
      mimeType: req.file.mimetype,
      body: Buffer.from(req.file.buffer),
    };

    const file = await drive.files.create({
      resource: fileMetadata,
      media: media,
      fields: "id, name, webViewLink, mimeType, size, createdTime",
    });

    res.json({
      success: true,
      fileId: file.data.id,
      fileName: file.data.name,
      link: file.data.webViewLink,
      size: file.data.size,
    });
  } catch (err) {
    console.error("Google Drive upload error:", err);
    res.status(500).json({ error: err.message || "Upload failed" });
  }
});

// ── List files in Google Drive ──
router.get("/list", async (req, res) => {
  try {
    const { accessToken, folderId } = req.query;
    if (!accessToken) {
      return res.status(400).json({ error: "Missing access token" });
    }

    const drive = getDriveClient(accessToken);
    const query = folderId ? `'${folderId}' in parents and trashed=false` : "trashed=false";

    const files = await drive.files.list({
      q: query,
      spaces: "drive",
      fields: "files(id, name, mimeType, size, createdTime, webViewLink)",
      pageSize: 100,
    });

    res.json({
      success: true,
      files: files.data.files || [],
    });
  } catch (err) {
    console.error("Google Drive list error:", err);
    res.status(500).json({ error: err.message || "List failed" });
  }
});

// ── Create folder in Google Drive ──
router.post("/create-folder", async (req, res) => {
  try {
    const { accessToken, folderName, parentFolderId } = req.body;
    if (!accessToken || !folderName) {
      return res.status(400).json({ error: "Missing access token or folder name" });
    }

    const drive = getDriveClient(accessToken);
    const fileMetadata = {
      name: folderName,
      mimeType: "application/vnd.google-apps.folder",
      parents: parentFolderId ? [parentFolderId] : [],
    };

    const folder = await drive.files.create({
      resource: fileMetadata,
      fields: "id, name, webViewLink",
    });

    res.json({
      success: true,
      folderId: folder.data.id,
      folderName: folder.data.name,
      link: folder.data.webViewLink,
    });
  } catch (err) {
    console.error("Google Drive create folder error:", err);
    res.status(500).json({ error: err.message || "Folder creation failed" });
  }
});

// ── Share file in Google Drive ──
router.post("/share", async (req, res) => {
  try {
    const { accessToken, fileId, email, role } = req.body;
    if (!accessToken || !fileId || !email) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const drive = getDriveClient(accessToken);
    await drive.permissions.create({
      fileId: fileId,
      requestBody: {
        role: role || "reader",
        type: "user",
        emailAddress: email,
      },
    });

    res.json({
      success: true,
      message: `File shared with ${email}`,
    });
  } catch (err) {
    console.error("Google Drive share error:", err);
    res.status(500).json({ error: err.message || "Share failed" });
  }
});

// ── Delete file from Google Drive ──
router.delete("/delete/:fileId", async (req, res) => {
  try {
    const { accessToken } = req.query;
    const { fileId } = req.params;

    if (!accessToken) {
      return res.status(400).json({ error: "Missing access token" });
    }

    const drive = getDriveClient(accessToken);
    await drive.files.delete({ fileId });

    res.json({
      success: true,
      message: "File deleted successfully",
    });
  } catch (err) {
    console.error("Google Drive delete error:", err);
    res.status(500).json({ error: err.message || "Delete failed" });
  }
});

export default router;
