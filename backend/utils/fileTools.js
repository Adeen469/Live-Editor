import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

export function getStorageRoot() {
  return path.resolve(process.cwd(), process.env.BASE_STORAGE_DIR || "./storage");
}

export function getUploadsDir() {
  return path.join(getStorageRoot(), "uploads");
}

export async function writeJson(filePath, data) {
  await ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf-8");
}

export async function readJson(filePath) {
  const raw = await fs.readFile(filePath, "utf-8");
  return JSON.parse(raw);
}

export async function fileExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export function sanitizeSegment(segment) {
  return segment
    .replace(/\.\./g, "")
    .replace(/^[\\/]+/, "")
    .replace(/[<>:"|?*]/g, "_");
}

export async function getFileTree(dirPath, maxDepth = 3, currentDepth = 0) {
  if (currentDepth >= maxDepth) return null;

  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const tree = {
    name: path.basename(dirPath),
    type: "folder",
    children: []
  };

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;

    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const subTree = await getFileTree(fullPath, maxDepth, currentDepth + 1);
      if (subTree) tree.children.push(subTree);
    } else {
      tree.children.push({
        name: entry.name,
        type: "file",
        size: (await fs.stat(fullPath)).size
      });
    }
  }

  return tree;
}
