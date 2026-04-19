import fs from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import { ensureDir, getStorageRoot, sanitizeSegment } from "../utils/fileTools.js";

export async function saveUploadedFiles(files, roomId) {
  if (!files || files.length === 0) {
    throw new Error("No files were uploaded");
  }

  const uploadId = uuidv4();
  const storageRoot = getStorageRoot();
  const uploadRoot = path.join(storageRoot, "uploads", roomId || "shared", uploadId);

  await ensureDir(uploadRoot);

  const savedFiles = [];

  for (const file of files) {
    const safe = sanitizeSegment(file.originalname || file.filename);
    const destination = path.join(uploadRoot, safe);
    
    // Create subdirectories if needed
    await ensureDir(path.dirname(destination));
    
    // Copy file from temp location to storage
    await fs.copyFile(file.path, destination);
    
    savedFiles.push({
      id: uuidv4(),
      filename: file.originalname || file.filename,
      safeName: safe,
      path: destination,
      size: file.size,
      mimeType: file.mimetype,
      uploadedAt: new Date().toISOString()
    });
  }

  return {
    uploadId,
    uploadRoot,
    files: savedFiles,
    totalSize: savedFiles.reduce((sum, f) => sum + f.size, 0),
    count: savedFiles.length
  };
}

export async function createFolder(folderName, parentPath) {
  const safe = sanitizeSegment(folderName);
  const newFolderPath = path.join(parentPath, safe);
  
  await ensureDir(newFolderPath);
  
  return {
    id: uuidv4(),
    name: safe,
    path: newFolderPath,
    createdAt: new Date().toISOString()
  };
}

export async function listUploadedFiles(uploadRoot) {
  try {
    const entries = await fs.readdir(uploadRoot, { withFileTypes: true });
    const items = [];

    for (const entry of entries) {
      const fullPath = path.join(uploadRoot, entry.name);
      const stat = await fs.stat(fullPath);

      items.push({
        id: uuidv4(),
        name: entry.name,
        type: entry.isDirectory() ? "folder" : "file",
        size: entry.isFile() ? stat.size : null,
        modifiedAt: stat.mtime.toISOString(),
        path: fullPath
      });
    }

    return items;
  } catch (err) {
    return [];
  }
}

export async function deleteFile(filePath) {
  try {
    const stat = await fs.stat(filePath);
    if (stat.isDirectory()) {
      await fs.rm(filePath, { recursive: true, force: true });
    } else {
      await fs.unlink(filePath);
    }
    return true;
  } catch (err) {
    console.error("Delete error:", err);
    return false;
  }
}
