import React, { useState, useRef } from "react";
import {
  Upload,
  Folder,
  File,
  Trash2,
  FolderPlus,
  RefreshCw,
  ChevronRight,
} from "lucide-react";

const FileUploadManager = ({ roomId }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPath, setCurrentPath] = useState(null);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const fileInputRef = useRef(null);

  const loadFiles = async (uploadId = null) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("roomId", roomId);
      if (uploadId) params.append("uploadId", uploadId);

      const res = await fetch(`http://localhost:5003/api/uploads/list?${params}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (data.success) {
        setItems(data.items);
      }
    } catch (err) {
      console.error("Load files error:", err);
    } finally {
      setLoading(false);
    }
  };

  const uploadFiles = async (files) => {
    if (files.length === 0) return;

    setLoading(true);
    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append("files", file);
      }
      formData.append("roomId", roomId);

      const res = await fetch("http://localhost:5003/api/uploads/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data = await res.json();
      if (data.success) {
        alert(`Uploaded ${data.count} file(s)`);
        loadFiles(data.uploadId);
      } else {
        alert("Upload failed: " + data.error);
      }
    } catch (err) {
      console.error("Upload error:", err);
      alert("Upload failed");
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const createNewFolder = async () => {
    if (!newFolderName.trim()) {
      alert("Enter folder name");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("http://localhost:5003/api/uploads/create-folder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          folderName: newFolderName,
          roomId,
          parentPath: currentPath,
        }),
      });

      const data = await res.json();
      if (data.success) {
        alert(`Folder created`);
        setNewFolderName("");
        setShowNewFolder(false);
        loadFiles();
      } else {
        alert("Failed: " + data.error);
      }
    } catch (err) {
      console.error("Create folder error:", err);
    } finally {
      setLoading(false);
    }
  };

  const deleteItem = async (item) => {
    if (!confirm(`Delete ${item.name}?`)) return;

    setLoading(true);
    try {
      const res = await fetch("http://localhost:5003/api/uploads/delete", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ filePath: item.path }),
      });

      const data = await res.json();
      if (data.success) {
        loadFiles();
      } else {
        alert("Delete failed: " + data.error);
      }
    } catch (err) {
      console.error("Delete error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        padding: "12px",
        borderTop: "1px solid var(--border)",
        fontSize: "12px",
        color: "var(--text-primary)",
        maxHeight: "400px",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <h4
        style={{
          fontSize: "11px",
          fontWeight: 600,
          color: "var(--text-secondary)",
          margin: "0 0 8px 0",
          textTransform: "uppercase",
          display: "flex",
          alignItems: "center",
          gap: "4px",
        }}
      >
        <Upload size={12} /> File Manager
      </h4>

      {/* Action buttons */}
      <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
        <label
          style={{
            flex: 1,
            padding: "6px 8px",
            borderRadius: "4px",
            border: "1px solid var(--border)",
            background: loading ? "var(--border)" : "var(--bg-tertiary)",
            color: "var(--text-primary)",
            cursor: loading ? "not-allowed" : "pointer",
            textAlign: "center",
            fontSize: "11px",
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "4px",
          }}
        >
          <Upload size={12} />
          Upload
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={(e) => uploadFiles(Array.from(e.target.files || []))}
            style={{ display: "none" }}
            disabled={loading}
          />
        </label>

        <button
          onClick={() => setShowNewFolder(!showNewFolder)}
          disabled={loading}
          style={{
            padding: "6px 8px",
            borderRadius: "4px",
            border: "1px solid var(--border)",
            background: "var(--bg-tertiary)",
            color: "var(--text-primary)",
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: "11px",
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            gap: "4px",
          }}
        >
          <FolderPlus size={12} />
          Folder
        </button>

        <button
          onClick={() => loadFiles()}
          disabled={loading}
          style={{
            padding: "6px 8px",
            borderRadius: "4px",
            border: "1px solid var(--border)",
            background: "var(--bg-tertiary)",
            color: "var(--text-primary)",
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: "11px",
          }}
        >
          <RefreshCw size={12} />
        </button>
      </div>

      {/* Create folder input */}
      {showNewFolder && (
        <div style={{ display: "flex", gap: "4px", marginBottom: "8px" }}>
          <input
            type="text"
            placeholder="Folder name..."
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && createNewFolder()}
            style={{
              flex: 1,
              padding: "4px 6px",
              borderRadius: "4px",
              border: "1px solid var(--border)",
              background: "var(--bg-tertiary)",
              color: "var(--text-primary)",
              fontSize: "11px",
            }}
          />
          <button
            onClick={createNewFolder}
            disabled={loading}
            style={{
              padding: "4px 8px",
              borderRadius: "4px",
              background: "var(--accent)",
              border: "none",
              color: "#0a0c0f",
              cursor: loading ? "not-allowed" : "pointer",
              fontSize: "11px",
              fontWeight: 600,
            }}
          >
            Create
          </button>
        </div>
      )}

      {/* File list */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          border: "1px solid var(--border)",
          borderRadius: "4px",
          backgroundColor: "var(--bg-tertiary)",
        }}
      >
        {items.length === 0 ? (
          <div
            style={{
              padding: "20px 10px",
              textAlign: "center",
              color: "var(--text-muted)",
              fontSize: "11px",
            }}
          >
            No files yet. Upload or create a folder.
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              style={{
                padding: "6px 8px",
                borderBottom: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "6px",
                fontSize: "10px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "4px", flex: 1 }}>
                {item.type === "folder" ? (
                  <Folder size={12} color="var(--accent)" />
                ) : (
                  <File size={12} color="var(--text-secondary)" />
                )}
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.name}
                </span>
                {item.size && (
                  <span
                    style={{
                      color: "var(--text-muted)",
                      fontSize: "9px",
                    }}
                  >
                    ({Math.round(item.size / 1024)} KB)
                  </span>
                )}
              </div>

              <button
                onClick={() => deleteItem(item)}
                disabled={loading}
                title="Delete"
                style={{
                  padding: "2px 4px",
                  background: "transparent",
                  border: "none",
                  cursor: loading ? "not-allowed" : "pointer",
                  color: "var(--red)",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <Trash2 size={10} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default FileUploadManager;
