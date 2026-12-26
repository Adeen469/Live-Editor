import { useEffect, useState, useRef } from "react";
import "./App.css";
import io from "socket.io-client";
import Editor from "@monaco-editor/react";
import { registerCompletionProviders } from "./completionProvider";
import Login from "./components/Login";
import RoomManager from "./components/RoomManager";
import AIAgent from "./components/AIAgent";
import FileTree from "./components/FileTree";
import Preview from "./components/Preview";
import { API_URL } from './config.js';
import Logo from "./components/Logo";
import {
  Menu, X, Copy, Check, Files, FilePlus2, FolderPlus, Upload,
  Users, Play, Map as MapIcon, Save, DoorOpen, CircleUserRound, FolderOpen,
} from "lucide-react";

let socket = null;
const getSocket = () => {
  if (!socket) socket = io(`${API_URL}`, { withCredentials: true });
  return socket;
};

const INLINE_UPLOAD_LIMIT = 80 * 1024;

const upsertById = (items, item, idKey) => {
  const itemId = item?.[idKey];
  if (itemId == null) return [...items, item];
  const index = items.findIndex((existing) => existing?.[idKey] === itemId);
  if (index === -1) return [...items, item];
  const next = [...items];
  next[index] = item;
  return next;
};

const App = () => {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [joined, setJoined] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [userName, setUserName] = useState("");
  const [language, setLanguage] = useState("javascript");
  const [code, setCode] = useState("// Select a file to start coding");
  const [copySuccess, setCopySuccess] = useState("");
  const [users, setUsers] = useState([]);
  const [typing, setTyping] = useState("");
  const [socketError, setSocketError] = useState("");
  const [minimapEnabled, setMinimapEnabled] = useState(true);
  const [autoSave, setAutoSave] = useState(false);
  const autoSaveTimeout = useRef(null);
  const [files, setFiles] = useState([]);
  const [folders, setFolders] = useState([]);
  const [currentFile, setCurrentFile] = useState(null);
  const [fileOpsLoading, setFileOpsLoading] = useState(false);
  const [fileOpsError, setFileOpsError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(null);
  const [folderMenuOpen, setFolderMenuOpen] = useState(null);
  
  // Compiler specific states
  const [showCompiler, setShowCompiler] = useState(false);
  const [srcDoc, setSrcDoc] = useState("");

  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);

  useEffect(() => {
    if (fileOpsError) {
      const timer = setTimeout(() => setFileOpsError(""), 4000);
      return () => clearTimeout(timer);
    }
  }, [fileOpsError]);

  // Close sidebar when clicking outside on mobile
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 768) {
        setSidebarOpen(false);
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Close sidebar when file is selected on mobile
  const selectFileWithAutoClose = (file) => {
    selectFile(file);
    if (window.innerWidth <= 768) {
      setSidebarOpen(false);
    }
  };

  useEffect(() => {
    fetch(`${API_URL}/api/auth/me`, { credentials: "include" })
      .then(r => { if (r.ok) return r.json(); throw new Error(); })
      .then(d => { setUser(d.user); setUserName(d.user.username); })
      .catch(() => setUser(null))
      .finally(() => setAuthLoading(false));
  }, []);

  const handleLogout = async () => {
    await fetch(`${API_URL}/api/auth/logout`, { method: "POST", credentials: "include" }).catch(console.error);
    setUser(null); setJoined(false);
  };

  useEffect(() => {
    if (!user || !joined) return;
    const sock = getSocket();
    sock.on("userJoined", setUsers);
    sock.on("codeUpdate", ({ fileId, code }) => {
      setFiles(p => p.map(f => f.file_id === fileId ? { ...f, content: code } : f));
      if (currentFile?.file_id === fileId) setCode(code);
    });
    sock.on("userTyping", u => { setTyping(`${u.slice(0, 10)} is typing…`); setTimeout(() => setTyping(""), 2000); });
    sock.on("languageUpdate", setLanguage);
    sock.on("fileCreated", f => setFiles(p => upsertById(p, f, "file_id")));
    sock.on("fileDeleted", id => {
      setFiles(p => p.filter(f => f.file_id != id));
      if (currentFile?.file_id == id) { setCurrentFile(null); setCode("// File deleted"); }
    });
    sock.on("fileRenamed", ({ fileId, newFilename }) => {
      setFiles(p => p.map(f => f.file_id === fileId ? { ...f, filename: newFilename } : f));
      setCurrentFile(p => p?.file_id === fileId ? { ...p, filename: newFilename } : p);
    });
    sock.on("folderCreated", f => setFolders(p => upsertById(p, f, "folder_id")));
    sock.on("folderDeleted", id => setFolders(p => p.filter(f => f.folder_id != id)));
    sock.on("error", err => { setSocketError(err.message || "Connection error"); setJoined(false); });
    return () => {
      ["userJoined","codeUpdate","userTyping","languageUpdate","fileCreated","fileDeleted","fileRenamed","folderCreated","folderDeleted","error"]
        .forEach(e => sock.off(e));
    };
  }, [currentFile, user, joined]);

  useEffect(() => {
    if (!joined || !roomId) return;
    Promise.all([
      fetch(`${API_URL}/api/files/${roomId}`, { credentials: "include" }).then(r => r.json()),
      fetch(`${API_URL}/api/folders/${roomId}`, { credentials: "include" }).then(r => r.json()),
    ])
      .then(([filesData, foldersData]) => {
        const uniqueFiles = Array.isArray(filesData)
          ? filesData.filter((file, index, all) => index === all.findIndex((entry) => entry.file_id === file.file_id))
          : [];
        const uniqueFolders = Array.isArray(foldersData)
          ? foldersData.filter((folder, index, all) => index === all.findIndex((entry) => entry.folder_id === folder.folder_id))
          : [];

        setFiles(uniqueFiles);
        setFolders(uniqueFolders);
        const lastId = localStorage.getItem(`lastFileId_${roomId}`);
        const toOpen = uniqueFiles.find(f => f.file_id == lastId) || uniqueFiles[0];
        if (toOpen) selectFile(toOpen);
      })
      .catch(err => console.error("Failed to load workspace:", err));
  }, [joined, roomId]);

  useEffect(() => {
    const h = () => getSocket().emit("leaveRoom");
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  useEffect(() => {
    const h = e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') e.preventDefault(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  // Load autosave preference per-room and cleanup debounce on unmount
  useEffect(() => {
    const key = roomId || 'global';
    const v = localStorage.getItem(`autosave_${key}`);
    setAutoSave(v === 'true');
  }, [roomId]);

  useEffect(() => {
    return () => { if (autoSaveTimeout.current) clearTimeout(autoSaveTimeout.current); };
  }, []);

  const getLang = (filename) =>
    ({ js:'javascript', jsx:'javascript', ts:'typescript', tsx:'typescript', py:'python', java:'java', cpp:'cpp', c:'c', html:'html', css:'css', json:'json', md:'markdown', sql:'sql' }
    [filename.split('.').pop().toLowerCase()] || 'plaintext');

  const selectFile = (file) => {
    setCurrentFile(file);
    setCode(file.content || "");
    setLanguage(getLang(file.filename));
    localStorage.setItem(`lastFileId_${roomId}`, file.file_id);
  };

  const leaveRoom = () => {
    getSocket().emit("leaveRoom");
    if (autoSaveTimeout.current) { clearTimeout(autoSaveTimeout.current); autoSaveTimeout.current = null; }
    setJoined(false); setRoomId(""); setCode("// start code here");
    setLanguage("javascript"); setUsers([]); setFiles([]); setFolders([]); setCurrentFile(null);
  };

  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    setCopySuccess("Copied!"); setTimeout(() => setCopySuccess(""), 2000);
  };

  const handleRunCompiler = () => {
    const htmlFile = files.find(f => f.filename.endsWith('.html'));
    const cssFile = files.find(f => f.filename.endsWith('.css'));
    const jsFile = files.find(f => f.filename.endsWith('.js') || f.filename.endsWith('.jsx'));

    const html = htmlFile ? htmlFile.content : '<h1>No HTML file found.</h1><p>Create an index.html file to preview.</p>';
    const css = cssFile ? cssFile.content : '';
    const js = jsFile ? jsFile.content : '';

    const escapedJs = js.replace(/<\/script>/gi, '<\\/script>');
    const newSrcDoc = `<!DOCTYPE html>
<html>
<head><style>${css}</style></head>
<body>
${html}
<script>${escapedJs}</script>
</body>
</html>`;
    
    setSrcDoc(newSrcDoc);
    setShowCompiler(true);
  };

  const handleCodeChange = (newCode) => {
    setCode(newCode);
    if (currentFile) {
      setFiles(p => p.map(f => f.file_id === currentFile.file_id ? { ...f, content: newCode } : f));
      const sock = getSocket();
      if (sock?.connected && joined) {
        sock.emit("codeChange", { roomId, fileId: currentFile.file_id, code: newCode });
        sock.emit("typing", { roomId, userName });
      }
      // Auto-save debounce: save to server after a short idle period
      if (autoSave) {
        if (autoSaveTimeout.current) clearTimeout(autoSaveTimeout.current);
        autoSaveTimeout.current = setTimeout(() => {
          handleUpdateFile(currentFile.file_id, newCode).catch(console.error);
        }, 1000);
      }
    }
  };

  const handleCreateFile = async (filename, content = "", folder_id = null) => {
    if (!filename?.trim()) return;
    setFileOpsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/files`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ roomId, filename: filename.trim(), content, folder_id }),
      });
      if (res.ok) {
        const file = await res.json();
        setFiles(p => upsertById(p, file, "file_id"));
        selectFile(file);
      } else {
        const err = await res.json();
        setFileOpsError(err.error || "Failed to create file");
      }
    } catch (err) {
      setFileOpsError("Error creating file: " + err.message);
    } finally {
      setFileOpsLoading(false);
    }
  };

  const handleDeleteFile = async (fileId, e) => {
    if (e) e.stopPropagation();
    if (files.length <= 1) { alert("Cannot delete the last file."); return; }
    setFileOpsLoading(true);
    try {
      await fetch(`${API_URL}/api/files/${fileId}`, { method: 'DELETE', credentials: 'include' });
      setFiles(p => p.filter(f => f.file_id !== fileId));
      if (currentFile?.file_id === fileId) { setCurrentFile(null); setCode("// File deleted"); }
    } catch (err) {
      setFileOpsError("Error deleting file: " + err.message);
    } finally {
      setFileOpsLoading(false);
    }
  };

  const handleRenameFile = async (fileId, newName, e) => {
    if (e) e.stopPropagation();
    if (!newName || newName.trim() === "") return;
    setFileOpsLoading(true);
    try {
      await fetch(`${API_URL}/api/files/${fileId}/rename`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ newFilename: newName }),
      });
      setFiles(p => p.map(f => f.file_id === fileId ? { ...f, filename: newName } : f));
      if (currentFile?.file_id === fileId) setCurrentFile(p => ({ ...p, filename: newName }));
    } catch (err) {
      setFileOpsError("Error renaming file: " + err.message);
    } finally {
      setFileOpsLoading(false);
    }
  };

  const handleMoveFile = async (fileId, folder_id) => {
    setFileOpsLoading(true);
    try {
      await fetch(`${API_URL}/api/files/${fileId}/move`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ folder_id }),
      });
      setFiles(p => p.map(f => f.file_id === fileId ? { ...f, folder_id } : f));
    } catch (err) {
      setFileOpsError("Error moving file: " + err.message);
    } finally {
      setFileOpsLoading(false);
    }
  };

  const handleUpdateFile = async (fileId, content) => {
    const res = await fetch(`${API_URL}/api/files/${fileId}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ content }),
    });
    if (!res.ok) {
      let message = `Save failed (${res.status})`;
      try {
        const err = await res.json();
        message = err.error || message;
      } catch {
        try {
          const text = await res.text();
          if (text) message = text;
        } catch {
          // ignore secondary parse errors
        }
      }
      setFileOpsError(message);
      throw new Error(message);
    }
    setFiles(p => p.map(f => f.file_id === fileId ? { ...f, content } : f));
    if (currentFile?.file_id === fileId) setCode(content);
    getSocket()?.emit("codeChange", { roomId, fileId, code: content });
  };

  const handleCreateFolder = async (name, parent_folder_id = null) => {
    if (!name?.trim()) return;
    setFileOpsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/folders`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ roomId, folderName: name.trim(), parentFolderId: parent_folder_id }),
      });
      if (res.ok) { 
        const folder = await res.json(); 
        setFolders(p => upsertById(p, folder, "folder_id")); 
      } else { 
        const err = await res.json(); 
        setFileOpsError(err.error || "Failed to create folder");
      }
    } catch (err) {
      setFileOpsError("Error creating folder: " + err.message);
    } finally {
      setFileOpsLoading(false);
    }
  };

  const uploadLargeFile = async (file, filename, folderId) => {
    const formData = new FormData();
    formData.append("roomId", roomId);
    formData.append("filename", filename);
    formData.append("file", file, filename);

    const res = await fetch(`${API_URL}/api/uploads/upload`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Upload failed (${res.status})`);
    }

    const result = await res.json();
    await handleCreateFile(
      filename,
      `// Uploaded file stored on the server (${result.uploadId || "external upload"}). Open the original upload if you need the full content.`,
      folderId
    );
  };

  const handleDeleteFolder = async (folderId) => {
    setFileOpsLoading(true);
    try {
      await fetch(`${API_URL}/api/folders/${folderId}`, { method: 'DELETE', credentials: 'include' });
      setFolders(p => p.filter(f => f.folder_id !== folderId));
      setFiles(p => p.map(f => f.folder_id === folderId ? { ...f, folder_id: null } : f));
    } catch (err) {
      setFileOpsError("Error deleting folder: " + err.message);
    } finally {
      setFileOpsLoading(false);
    }
  };

  const handleRenameFolder = async (folderId, newName) => {
    if (!newName || newName.trim() === "") return;
    setFileOpsLoading(true);
    try {
      await fetch(`${API_URL}/api/folders/${folderId}/rename`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ newName }),
      });
      setFolders(p => p.map(f => f.folder_id === folderId ? { ...f, name: newName } : f));
    } catch (err) {
      setFileOpsError("Error renaming folder: " + err.message);
    } finally {
      setFileOpsLoading(false);
    }
  };

  const handleUploadFile = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setFileOpsLoading(true);
    try {
      for (const file of files) {
        if (file.size > INLINE_UPLOAD_LIMIT) {
          await uploadLargeFile(file, file.name, null);
          continue;
        }

        const content = await file.text();
        await handleCreateFile(file.name, content, null);
      }
    } catch (err) {
      setFileOpsError("Error uploading file: " + err.message);
    } finally {
      setFileOpsLoading(false);
    }
    e.target.value = "";
  };

  const handleUploadFolder = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setFileOpsLoading(true);
    try {
      const fileArray = Array.from(files);
      const rootFolderName = fileArray[0]?.webkitRelativePath.split('/')[0];
      
      if (rootFolderName) {
        const folderIdMap = new Map(); // maps "path/to/folder" -> folder_id
        
        // Step 1: Extract all unique folder paths and sort by depth (create parents first)
        const allFolderPaths = new Set();
        fileArray.forEach(file => {
          const pathParts = file.webkitRelativePath.split('/');
          // Build all parent folder paths (skip root and filename)
          for (let i = 1; i < pathParts.length - 1; i++) {
            allFolderPaths.add(pathParts.slice(0, i + 1).join('/'));
          }
        });

        const sortedPaths = Array.from(allFolderPaths).sort((a, b) => {
          // Sort by depth (shallow first) so parents are created before children
          return a.split('/').length - b.split('/').length;
        });

        // Step 2: Create all folders in hierarchy (Google Drive style)
        // First create root folder
        const rootFolderRes = await fetch(`${API_URL}/api/folders`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
          body: JSON.stringify({ roomId, folderName: rootFolderName, parentFolderId: null }),
        });

        if (!rootFolderRes.ok) {
          const err = await rootFolderRes.json().catch(() => ({}));
          throw new Error(err.error || `Folder creation failed (${rootFolderRes.status})`);
        }

        const rootFolder = await rootFolderRes.json();
        folderIdMap.set(rootFolderName, rootFolder.folder_id);
        setFolders((current) => upsertById(current, rootFolder, "folder_id"));

        // Then create all subfolders in order
        for (const folderPath of sortedPaths) {
          const parts = folderPath.split('/');
          const folderName = parts[parts.length - 1];
          const parentPath = parts.slice(0, -1).join('/');
          const parentFolderId = folderIdMap.get(parentPath);

          const folderRes = await fetch(`${API_URL}/api/folders`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
            body: JSON.stringify({ roomId, folderName, parentFolderId }),
          });

          if (!folderRes.ok) {
            const err = await folderRes.json().catch(() => ({}));
            throw new Error(err.error || `Folder creation failed (${folderRes.status})`);
          }

          const folder = await folderRes.json();
          folderIdMap.set(folderPath, folder.folder_id);
          setFolders((current) => upsertById(current, folder, "folder_id"));
        }

        // Step 3: Create all files in their correct folders
        for (const file of fileArray) {
          const pathParts = file.webkitRelativePath.split('/');
          const fileName = pathParts[pathParts.length - 1];
          const parentPath = pathParts.slice(0, -1).join('/');
          const parentFolderId = folderIdMap.get(parentPath);

          if (file.size > INLINE_UPLOAD_LIMIT) {
            await uploadLargeFile(file, fileName, parentFolderId);
            continue;
          }

          const content = await file.text();
          await handleCreateFile(fileName, content, parentFolderId);
        }
      }
    } catch (err) {
      setFileOpsError("Error uploading folder: " + err.message);
    } finally {
      setFileOpsLoading(false);
    }
    e.target.value = "";
  };

  const handleEditorDidMount = (editor, monaco) => { registerCompletionProviders(monaco); editor.focus(); };

  if (authLoading) return <div className="loading">Loading</div>;
  if (!user) return <Login onLogin={u => { setUser(u); setUserName(u.username); }} />;

  if (!joined) {
    const handleRoomReady = (id) => {
      setRoomId(id); setSocketError("");
      getSocket().emit("join", { roomId: id, userName });
      setJoined(true);
    };
    return (
      <div className="join-container">
        {socketError && <div className="socket-error">{socketError}</div>}
        <RoomManager onRoomReady={handleRoomReady} onLogout={handleLogout} />
      </div>
    );
  }

  return (
    <div className="editor-container">
      {/* Error Notification */}
      {fileOpsError && (
        <div style={{
          position: "fixed", top: "12px", right: "12px", zIndex: 5000,
          background: "#ef4444", color: "#fff", padding: "12px 16px",
          borderRadius: "6px", fontSize: "12px", maxWidth: "300px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.3)", animation: "slideIn 0.3s ease",
        }}>
          <style>{`@keyframes slideIn { from { transform: translateX(400px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`}</style>
          {fileOpsError}
        </div>
      )}

      {/* Mobile Sidebar Toggle */}
      <button
        className="sidebar-toggle"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        title="Toggle sidebar"
      >
        {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
      </button>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay visible"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── LEFT SIDEBAR ── */}
      <div className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-brand"><Logo size={30} wordmark /></div>
        <div className="room-info">
          <div className="room-label">Current Room</div>
          <div className="room-name">#{roomId}</div>
          <button className="copy-button" onClick={copyRoomId}>
            {copySuccess ? <Check size={13} /> : <Copy size={13} />} {copySuccess || "Copy Room ID"}
          </button>
        </div>

        {/* Explorer */}
        <div className="sidebar-section explorer-section">
          <div className="section-title">
            <span className="section-title-label"><Files size={13} /> Explorer</span>
            <div style={{ display: "flex", gap: "4px", position: "relative" }}>
              {/* File Menu */}
              <button 
                title="New File" 
                className="icon-btn"
                onClick={() => setFileMenuOpen(!fileMenuOpen)}
              >
                <FilePlus2 size={15} />
              </button>
              {fileMenuOpen && (
                <div style={{
                  position: "absolute", top: "24px", right: "32px",
                  background: "var(--bg-tertiary)", border: "1px solid var(--border)",
                  borderRadius: "6px", padding: "4px", minWidth: "140px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.3)", zIndex: 1000,
                }}>
                  <button
                    onClick={() => {
                      const n = prompt("File name:");
                      if (n) handleCreateFile(n);
                      setFileMenuOpen(false);
                    }}
                    className="menu-item"
                    style={{
                      width: "100%", padding: "8px 12px", border: "none",
                      background: "transparent", color: "var(--text-primary)",
                      fontSize: "12px", cursor: "pointer", textAlign: "left",
                      borderRadius: "4px", marginBottom: "2px",
                    }}
                    onMouseEnter={(e) => e.target.style.background = "rgba(255,255,255,0.1)"}
                    onMouseLeave={(e) => e.target.style.background = "transparent"}
                  >
                    <FilePlus2 size={13} /> Create File
                  </button>
                  <button
                    onClick={() => {
                      fileInputRef.current?.click();
                      setFileMenuOpen(false);
                    }}
                    className="menu-item"
                    style={{
                      width: "100%", padding: "8px 12px", border: "none",
                      background: "transparent", color: "var(--text-primary)",
                      fontSize: "12px", cursor: "pointer", textAlign: "left",
                      borderRadius: "4px",
                    }}
                    onMouseEnter={(e) => e.target.style.background = "rgba(255,255,255,0.1)"}
                    onMouseLeave={(e) => e.target.style.background = "transparent"}
                  >
                    <Upload size={13} /> Upload File
                  </button>
                </div>
              )}

              {/* Folder Menu */}
              <button 
                title="New Folder" 
                className="icon-btn"
                onClick={() => setFolderMenuOpen(!folderMenuOpen)}
              >
                <FolderPlus size={15} />
              </button>
              {folderMenuOpen && (
                <div style={{
                  position: "absolute", top: "24px", right: "0px",
                  background: "var(--bg-tertiary)", border: "1px solid var(--border)",
                  borderRadius: "6px", padding: "4px", minWidth: "140px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.3)", zIndex: 1000,
                }}>
                  <button
                    onClick={() => {
                      const n = prompt("Folder name:");
                      if (n) handleCreateFolder(n);
                      setFolderMenuOpen(false);
                    }}
                    className="menu-item"
                    style={{
                      width: "100%", padding: "8px 12px", border: "none",
                      background: "transparent", color: "var(--text-primary)",
                      fontSize: "12px", cursor: "pointer", textAlign: "left",
                      borderRadius: "4px", marginBottom: "2px",
                    }}
                    onMouseEnter={(e) => e.target.style.background = "rgba(255,255,255,0.1)"}
                    onMouseLeave={(e) => e.target.style.background = "transparent"}
                  >
                    <FolderPlus size={13} /> Create Folder
                  </button>
                  <button
                    onClick={() => {
                      folderInputRef.current?.click();
                      setFolderMenuOpen(false);
                    }}
                    className="menu-item"
                    style={{
                      width: "100%", padding: "8px 12px", border: "none",
                      background: "transparent", color: "var(--text-primary)",
                      fontSize: "12px", cursor: "pointer", textAlign: "left",
                      borderRadius: "4px",
                    }}
                    onMouseEnter={(e) => e.target.style.background = "rgba(255,255,255,0.1)"}
                    onMouseLeave={(e) => e.target.style.background = "transparent"}
                  >
                    <Upload size={13} /> Upload Folder
                  </button>
                </div>
              )}

              {/* Hidden File Inputs */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                style={{ display: "none" }}
                onChange={handleUploadFile}
              />
              <input
                ref={folderInputRef}
                type="file"
                webkitdirectory="true"
                directory="true"
                style={{ display: "none" }}
                onChange={handleUploadFolder}
              />
            </div>
          </div>
          <FileTree
            files={files} folders={folders} roomId={roomId} activeFile={currentFile}
            onSelectFile={selectFileWithAutoClose} onCreateFile={handleCreateFile}
            onDeleteFile={handleDeleteFile} onRenameFile={handleRenameFile}
            onMoveFile={handleMoveFile} onCreateFolder={handleCreateFolder}
            onDeleteFolder={handleDeleteFolder} onRenameFolder={handleRenameFolder}
          />
        </div>

        {/* Users */}
        <div className="sidebar-section">
          <div className="section-title"><span className="section-title-label"><Users size={13} /> Users in Room</span></div>
          <ul className="users-list">
            {users.map((u, i) => (
              <li key={i} className="user-item"><span className="user-dot" />{u}</li>
            ))}
          </ul>
        </div>

        <p className="typing-indicator">{typing}</p>

        <div className="sidebar-actions">
          <button className="btn-compiler" onClick={handleRunCompiler} style={{
            background: "#ffffff", color: "#000", border: "none", padding: "8px 12px",
            borderRadius: "8px", cursor: "pointer", fontWeight: "600", marginBottom: "8px", width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "7px"
          }}>
            <Play size={14} /> Run Compiler
          </button>
          <button className={`btn-minimap ${minimapEnabled ? "on" : "off"}`} onClick={() => setMinimapEnabled(p => !p)}>
            <MapIcon size={13} /> Minimap {minimapEnabled ? "ON" : "OFF"}
          </button>
          <button className={`btn-autosave ${autoSave ? "on" : "off"}`} onClick={() => {
            const key = roomId || 'global';
            const nv = !autoSave;
            setAutoSave(nv);
            try { localStorage.setItem(`autosave_${key}`, nv); } catch (e) { /* ignore */ }
          }}>
            <Save size={13} /> Auto-save {autoSave ? "ON" : "OFF"}
          </button>
          <button className="btn-leave" onClick={leaveRoom}><DoorOpen size={13} /> Leave Room</button>
          <button className="btn-logout" onClick={handleLogout}><CircleUserRound size={13} /> {user.username} · Logout</button>
        </div>

      </div>

      {/* ── EDITOR ── */}
      <div className="editor-wrapper" style={{ position: "relative" }}>
        {showCompiler ? (
          <Preview
            srcDoc={srcDoc}
            onClose={() => setShowCompiler(false)}
          />
        ) : null}
        {currentFile ? (
          <Editor
            height="100%" language={language} value={code}
            onChange={handleCodeChange} onMount={handleEditorDidMount} theme="lp-dark"
            options={{
              minimap: { enabled: minimapEnabled, side: "right", size: "proportional", showSlider: "always" },
              fontSize: 14, fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              suggestOnTriggerCharacters: true,
              quickSuggestions: { other: true, comments: true, strings: true },
              acceptSuggestionOnEnter: "on", tabCompletion: "on",
              wordBasedSuggestions: true, smoothScrolling: true,
              cursorSmoothCaretAnimation: "on", renderLineHighlight: "gutter",
              padding: { top: 12, bottom: 12 },
            }}
          />
        ) : (
          <div className="no-file-selected">
            <div className="nfs-icon"><Logo size={56} /></div>
            <h2>No file selected</h2>
            <p>Create or select a file from the explorer</p>
          </div>
        )}
      </div>

      {/* ── AI AGENT ── */}
      <AIAgent
        code={code} language={language} files={files} roomId={roomId}
        onCreateFile={handleCreateFile} onDeleteFile={handleDeleteFile}
        onRenameFile={handleRenameFile} onUpdateFile={handleUpdateFile}
      />
    </div>
  );
};

export default App;