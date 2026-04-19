import React, { useState } from "react";
import { Upload, Folder, Share2, Trash2, Link as LinkIcon, Loader2 } from "lucide-react";

const GoogleDriveUpload = ({ roomId, accessToken }) => {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [folderId, setFolderId] = useState(null);
  const [shareEmail, setShareEmail] = useState("");
  const [shareFileId, setShareFileId] = useState("");

  const uploadFile = async (file) => {
    if (!accessToken) {
      alert("Please authenticate with Google first");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("accessToken", accessToken);
      formData.append("folderId", folderId || "");

      const res = await fetch("http://localhost:5003/api/drive/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data = await res.json();
      if (data.success) {
        alert(`File uploaded: ${data.fileName}`);
        loadFiles();
      } else {
        alert("Upload failed: " + data.error);
      }
    } catch (err) {
      console.error("Upload error:", err);
      alert("Upload failed");
    } finally {
      setLoading(false);
    }
  };

  const loadFiles = async () => {
    if (!accessToken) return;

    try {
      const res = await fetch(
        `http://localhost:5003/api/drive/list?accessToken=${accessToken}&folderId=${folderId || ""}`,
        { credentials: "include" }
      );
      const data = await res.json();
      if (data.success) {
        setFiles(data.files);
      }
    } catch (err) {
      console.error("Load files error:", err);
    }
  };

  const createFolder = async () => {
    if (!accessToken) return;
    const folderName = prompt("Folder name:");
    if (!folderName) return;

    setLoading(true);
    try {
      const res = await fetch("http://localhost:5003/api/drive/create-folder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          accessToken,
          folderName,
          parentFolderId: folderId || "",
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert("Folder created");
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

  const shareFile = async () => {
    if (!accessToken || !shareFileId || !shareEmail) {
      alert("Select file and enter email");
      return;
    }

    try {
      const res = await fetch("http://localhost:5003/api/drive/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          accessToken,
          fileId: shareFileId,
          email: shareEmail,
          role: "reader",
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert("File shared!");
        setShareEmail("");
        setShareFileId("");
      } else {
        alert("Share failed: " + data.error);
      }
    } catch (err) {
      console.error("Share error:", err);
    }
  };

  const deleteFile = async (fileId) => {
    if (!accessToken) return;
    if (!confirm("Delete this file?")) return;

    try {
      const res = await fetch(
        `http://localhost:5003/api/drive/delete/${fileId}?accessToken=${accessToken}`,
        { method: "DELETE", credentials: "include" }
      );
      const data = await res.json();
      if (data.success) {
        alert("File deleted");
        loadFiles();
      } else {
        alert("Delete failed: " + data.error);
      }
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  return (
    <div
      style={{
        padding: "12px",
        borderTop: "1px solid var(--border)",
        fontSize: "12px",
        color: "var(--text-primary)",
      }}
    >
      <div style={{ marginBottom: "10px" }}>
        <h4
          style={{
            fontSize: "11px",
            fontWeight: 600,
            color: "var(--text-secondary)",
            margin: "0 0 8px 0",
            textTransform: "uppercase",
          }}
        >
          <Upload size={12} style={{ marginRight: 4, verticalAlign: "text-bottom" }} />
          Google Drive
        </h4>

        <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
          <label
            style={{
              flex: 1,
              padding: "6px 8px",
              borderRadius: "4px",
              border: "1px solid var(--border)",
              background: "var(--bg-tertiary)",
              cursor: "pointer",
              textAlign: "center",
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => (e.target.style.borderColor = "var(--accent)")}
            onMouseLeave={(e) => (e.target.style.borderColor = "var(--border)")}
          >
            <input
              type="file"
              onChange={(e) => {
                if (e.target.files[0]) uploadFile(e.target.files[0]);
              }}
              style={{ display: "none" }}
              disabled={loading}
            />
            {loading ? (
              <Loader2 size={12} style={{ verticalAlign: "text-bottom" }} />
            ) : (
              <Upload size={12} style={{ verticalAlign: "text-bottom", marginRight: "2px" }} />
            )}
            Upload
          </label>
          <button
            onClick={createFolder}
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
            <Folder size={12} style={{ marginRight: "2px", verticalAlign: "text-bottom" }} />
            New Folder
          </button>
        </div>

        {files.length > 0 && (
          <div
            style={{
              maxHeight: "200px",
              overflowY: "auto",
              border: "1px solid var(--border)",
              borderRadius: "4px",
              marginBottom: "8px",
            }}
          >
            {files.map((file) => (
              <div
                key={file.id}
                style={{
                  padding: "6px 8px",
                  borderBottom: "1px solid var(--border)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "10px",
                }}
              >
                <span
                  style={{
                    flex: 1,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {file.name}
                </span>
                <div style={{ display: "flex", gap: "4px" }}>
                  <button
                    onClick={() => window.open(file.webViewLink)}
                    title="Open in Drive"
                    style={{
                      padding: "2px 4px",
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      color: "var(--accent)",
                    }}
                  >
                    <LinkIcon size={10} />
                  </button>
                  <button
                    onClick={() => {
                      setShareFileId(file.id);
                    }}
                    title="Share"
                    style={{
                      padding: "2px 4px",
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      color: "var(--accent)",
                    }}
                  >
                    <Share2 size={10} />
                  </button>
                  <button
                    onClick={() => deleteFile(file.id)}
                    title="Delete"
                    style={{
                      padding: "2px 4px",
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      color: "var(--red)",
                    }}
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {shareFileId && (
          <div style={{ display: "flex", gap: "4px" }}>
            <input
              type="email"
              placeholder="email@example.com"
              value={shareEmail}
              onChange={(e) => setShareEmail(e.target.value)}
              style={{
                flex: 1,
                padding: "4px 6px",
                borderRadius: "4px",
                border: "1px solid var(--border)",
                background: "var(--bg-tertiary)",
                color: "var(--text-primary)",
                fontSize: "10px",
              }}
            />
            <button
              onClick={shareFile}
              style={{
                padding: "4px 8px",
                borderRadius: "4px",
                background: "var(--accent)",
                border: "none",
                color: "#0a0c0f",
                cursor: "pointer",
                fontSize: "10px",
              }}
            >
              Share
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default GoogleDriveUpload;
