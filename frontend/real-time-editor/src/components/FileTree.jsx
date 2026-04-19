import { useState, useRef, useEffect, useCallback } from "react";
import "./FileTree.css";

// ── Toast Notification ──
const Toast = ({ message, type = "info", onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColor = {
    success: "rgba(16, 185, 129, 0.15)",
    error: "rgba(239, 68, 68, 0.15)",
    warning: "rgba(245, 158, 11, 0.15)",
    info: "rgba(124, 58, 237, 0.15)",
  }[type] || "rgba(124, 58, 237, 0.15)";

  const borderColor = {
    success: "rgba(16, 185, 129, 0.4)",
    error: "rgba(239, 68, 68, 0.4)",
    warning: "rgba(245, 158, 11, 0.4)",
    info: "rgba(124, 58, 237, 0.4)",
  }[type] || "rgba(124, 58, 237, 0.4)";

  const textColor = {
    success: "#6ee7b7",
    error: "#fca5a5",
    warning: "#fcd34d",
    info: "#c4b5fd",
  }[type] || "#c4b5fd";

  const icons = {
    success: "✓",
    error: "✕",
    warning: "⚠",
    info: "ℹ",
  };

  return (
    <div style={{
      position: "fixed",
      bottom: "16px",
      right: "16px",
      backgroundColor: bgColor,
      border: `1px solid ${borderColor}`,
      color: textColor,
      padding: "12px 16px",
      borderRadius: "8px",
      fontSize: "13px",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      alignItems: "center",
      gap: "10px",
      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
      animation: "slideIn 0.3s ease",
      maxWidth: "320px",
      zIndex: 5001,
    }}>
      <span style={{ fontSize: "16px", fontWeight: "bold" }}>{icons[type]}</span>
      <span style={{ flex: 1 }}>{message}</span>
    </div>
  );
};

// ── Keyboard Shortcuts Help ──
const KeyboardHelp = () => (
  <div style={{
    position: "fixed", bottom: "12px", right: "12px", zIndex: 5000,
    background: "#0a0a12", border: "1px solid #2a2a40", borderRadius: "8px",
    padding: "12px 16px", fontSize: "11px", color: "#9090b0",
    maxWidth: "220px", fontFamily: "monospace",
    boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
  }}>
    <div style={{ color: "#d0d0f0", fontWeight: "bold", marginBottom: "6px" }}>⌨️ Shortcuts</div>
    <div style={{ lineHeight: "1.6" }}>
      <div><span style={{ color: "#7c3aed" }}>Ctrl+N</span> New File</div>
      <div><span style={{ color: "#7c3aed" }}>Ctrl+Shift+N</span> New Folder</div>
      <div><span style={{ color: "#10b981" }}>Ctrl+F</span> Search</div>
      <div><span style={{ color: "#f59e0b" }}>?</span> Toggle Help</div>
    </div>
  </div>
);


// ── File/Folder Icons ──
const FILE_ICONS = {
  js:   { icon: "📜", color: "#f7df1e", label: "JavaScript" },
  jsx:  { icon: "⚛️",  color: "#61dafb", label: "React JSX" },
  ts:   { icon: "📘", color: "#3178c6", label: "TypeScript" },
  tsx:  { icon: "⚛️",  color: "#3178c6", label: "React TSX" },
  py:   { icon: "🐍", color: "#3572a5", label: "Python" },
  html: { icon: "🌐", color: "#e34c26", label: "HTML" },
  css:  { icon: "🎨", color: "#563d7c", label: "CSS" },
  scss: { icon: "🎨", color: "#c6538c", label: "SCSS" },
  json: { icon: "📋", color: "#cbcb41", label: "JSON" },
  md:   { icon: "📝", color: "#083fa1", label: "Markdown" },
  sql:  { icon: "🗃️",  color: "#e38c00", label: "SQL" },
  java: { icon: "☕", color: "#b07219", label: "Java" },
  cpp:  { icon: "⚙️",  color: "#f34b7d", label: "C++" },
  c:    { icon: "⚙️",  color: "#555555", label: "C" },
  sh:   { icon: "💻", color: "#89e051", label: "Shell" },
  env:  { icon: "🔑", color: "#ecc94b", label: "Env" },
  txt:  { icon: "📄", color: "#9090b0", label: "Text" },
  xml:  { icon: "📦", color: "#ff6600", label: "XML" },
};
const getFileIcon = (filename) => {
  const ext = filename.split('.').pop().toLowerCase();
  return FILE_ICONS[ext] || { icon: "📄", color: "#9090b0", label: "File" };
};

const uniqueById = (items, idKey) => {
  const seen = new Set();
  return items.filter((item) => {
    const id = item?.[idKey];
    if (id == null || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

// ── Dialog Component ──
const Dialog = ({ title, message, input, inputPlaceholder, inputValue, onConfirm, onCancel, isDanger = false }) => {
  const [value, setValue] = useState(inputValue || "");
  const inputRef = useRef(null);

  useEffect(() => {
    if (input && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [input]);

  const handleConfirm = () => {
    if (input) {
      if (!value.trim()) return;
      onConfirm(value.trim());
    } else {
      onConfirm();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleConfirm();
    if (e.key === "Escape") onCancel();
  };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex",
      alignItems: "center", justifyContent: "center", zIndex: 10000,
    }}>
      <div style={{
        background: "#0a0a12", border: "1px solid #2a2a40", borderRadius: "10px",
        padding: "20px", maxWidth: "400px", width: "90%", boxShadow: "0 20px 60px rgba(0,0,0,0.8)",
      }}>
        <h3 style={{ margin: "0 0 8px 0", color: "#e0e0ff", fontSize: "16px" }}>{title}</h3>
        <p style={{ margin: "0 0 16px 0", color: "#9090b0", fontSize: "13px" }}>{message}</p>
        
        {input && (
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={e => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={inputPlaceholder}
            style={{
              width: "100%", padding: "8px 10px", margin: "0 0 16px 0",
              background: "#1a1a2e", border: "1px solid #2a2a40", borderRadius: "6px",
              color: "#e0e0ff", fontSize: "12px", fontFamily: "JetBrains Mono, monospace",
              boxSizing: "border-box",
            }}
          />
        )}

        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
          <button
            onClick={onCancel}
            style={{
              padding: "6px 12px", background: "#2a2a40", border: "none",
              borderRadius: "6px", color: "#9090b0", cursor: "pointer", fontSize: "12px",
              transition: "all 0.15s",
            }}
            onMouseEnter={e => e.currentTarget.style.background = "#3a3a55"}
            onMouseLeave={e => e.currentTarget.style.background = "#2a2a40"}
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={input && !value.trim()}
            style={{
              padding: "6px 12px", background: isDanger ? "#ef4444" : "#7c3aed",
              border: "none", borderRadius: "6px", color: "#fff", cursor: "pointer",
              fontSize: "12px", opacity: input && !value.trim() ? 0.5 : 1,
              transition: "all 0.15s",
            }}
            onMouseEnter={e => !e.currentTarget.disabled && (e.currentTarget.style.opacity = "0.8")}
            onMouseLeave={e => e.currentTarget.style.opacity = "1"}
          >
            {isDanger ? "Delete" : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Context Menu ──
const ContextMenu = ({ x, y, items, onClose }) => {
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  return (
    <div ref={ref} style={{
      position: "fixed", top: y, left: x, zIndex: 9999,
      background: "#1a1a2e", border: "1px solid #3a3a55",
      borderRadius: "8px", padding: "4px", minWidth: "160px",
      boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
      animation: "fadeIn 0.1s ease",
    }}>
      {items.map((item, i) =>
        item === "---" ? (
          <div key={i} style={{ height: "1px", background: "#2a2a40", margin: "3px 0" }} />
        ) : (
          <div key={i} onClick={() => { item.action(); onClose(); }} style={{
            padding: "7px 12px", fontSize: "12px", color: item.danger ? "#ef4444" : "#d0d0f0",
            borderRadius: "5px", cursor: "pointer", display: "flex", alignItems: "center", gap: "8px",
            transition: "background 0.1s", opacity: item.disabled ? 0.5 : 1,
            pointerEvents: item.disabled ? "none" : "auto",
          }}
          onMouseEnter={e => e.currentTarget.style.background = item.danger ? "rgba(239,68,68,0.1)" : "#252538"}
          onMouseLeave={e => e.currentTarget.style.background = "transparent"}
          title={item.title}
          >
            <span>{item.icon}</span> {item.label}
          </div>
        )
      )}
    </div>
  );
};

// ── Single File Item ──
const FileItem = ({ file, isActive, onSelect, onDelete, onRename, onMoveFile, folders, onFileStatus }) => {
  const { icon, color } = getFileIcon(file.filename);
  const [dragging, setDragging] = useState(false);
  const [ctxMenu, setCtxMenu] = useState(null);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(file.filename);
  const renameInputRef = useRef(null);

  useEffect(() => {
    if (renaming && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renaming]);

  const handleCtx = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setCtxMenu({ x: e.clientX, y: e.clientY });
  };

  const handleRenameSubmit = () => {
    const newName = renameValue.trim();
    if (!newName || newName === file.filename) {
      setRenaming(false);
      return;
    }
    onRename(file.file_id, newName);
    setRenaming(false);
    onFileStatus?.("renamed", `Renamed to "${newName}"`);
  };

  const handleRenameKeyDown = (e) => {
    if (e.key === "Enter") handleRenameSubmit();
    if (e.key === "Escape") setRenaming(false);
  };

  const menuItems = [
    { icon: "✏️", label: "Rename", action: () => setRenaming(true) },
    { icon: "📂", label: "Move to folder", action: () => {
      const folderNames = ["Root", ...folders.map(f => f.name)];
      const choice = prompt(`Move "${file.filename}" to:\n${folderNames.map((n,i) => `${i}: ${n}`).join("\n")}\n\nEnter number:`);
      if (choice === null) return;
      const idx = parseInt(choice);
      if (isNaN(idx)) return;
      const targetFolder = idx === 0 ? null : folders[idx - 1];
      onMoveFile(file.file_id, targetFolder ? targetFolder.folder_id : null);
      onFileStatus?.("moved", targetFolder ? `Moved to "${targetFolder.name}"` : "Moved to root");
    }},
    "---",
    { icon: "🗑️", label: "Delete", danger: true, action: () => {
      if (window.confirm(`Delete "${file.filename}"?`)) {
        onDelete(file.file_id);
        onFileStatus?.("deleted", `"${file.filename}" deleted`);
      }
    }},
  ];

  if (renaming) {
    return (
      <div style={{
        display: "flex", alignItems: "center", gap: "7px",
        padding: "5px 8px 5px 12px", borderRadius: "5px",
        background: "rgba(124,58,237,0.15)", border: "1px solid #7c3aed",
        transition: "all 0.1s", userSelect: "none",
      }}>
        <span style={{ fontSize: "13px" }}>{icon}</span>
        <input
          ref={renameInputRef}
          type="text"
          value={renameValue}
          onChange={e => setRenameValue(e.target.value)}
          onBlur={handleRenameSubmit}
          onKeyDown={handleRenameKeyDown}
          style={{
            flex: 1, background: "#1a1a2e", border: "1px solid #3a3a55",
            borderRadius: "4px", padding: "2px 4px", color: "#c0c0e0",
            fontSize: "12px", fontFamily: "JetBrains Mono, monospace",
            outline: "none",
          }}
          onClick={e => e.stopPropagation()}
        />
      </div>
    );
  }

  return (
    <>
      <div
        draggable
        onDragStart={e => { e.dataTransfer.setData("fileId", file.file_id); setDragging(true); }}
        onDragEnd={() => setDragging(false)}
        onClick={() => onSelect(file)}
        onContextMenu={handleCtx}
        title={file.filename}
        style={{
          display: "flex", alignItems: "center", gap: "7px",
          padding: "6px 8px 6px 12px",
          borderRadius: "6px", cursor: "pointer",
          background: isActive ? "rgba(124,58,237,0.15)" : dragging ? "rgba(124,58,237,0.1)" : "transparent",
          border: `1px solid ${isActive ? "#7c3aed" : "transparent"}`,
          opacity: dragging ? 0.5 : 1,
          transition: "all 0.15s ease",
          userSelect: "none",
          position: "relative",
        }}
        onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
        onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = "transparent"; }}
      >
        <span style={{ fontSize: "13px", flexShrink: 0 }}>{icon}</span>
        <span style={{
          flex: 1, fontSize: "12px", fontFamily: "JetBrains Mono, monospace",
          color: isActive ? "#a78bfa" : "#c0c0e0",
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        }}>{file.filename}</span>
        {isActive && <span style={{ fontSize: "10px", color: "#7c3aed", flexShrink: 0 }}>●</span>}
      </div>

      {ctxMenu && (
        <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={menuItems} onClose={() => setCtxMenu(null)} />
      )}
    </>
  );
};

// ── Folder Item ──
const FolderItem = ({ folder, files, folders, allFolders, activeFile, onSelect, onDeleteFile, onRenameFile, onMoveFile, onDeleteFolder, onRenameFolder, onCreateFile, onCreateFolder, depth = 0, onFileStatus }) => {
  const [open, setOpen] = useState(true);
  const [ctxMenu, setCtxMenu] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(folder.name);
  const renameInputRef = useRef(null);
  const [showDialog, setShowDialog] = useState(null);

  useEffect(() => {
    if (renaming && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renaming]);

  const childFolders = allFolders.filter(f => f.parent_folder_id === folder.folder_id);
  const childFiles = files.filter(f => f.folder_id === folder.folder_id);

  const handleCtx = (e) => { e.preventDefault(); e.stopPropagation(); setCtxMenu({ x: e.clientX, y: e.clientY }); };

  const handleDrop = (e) => {
    e.preventDefault(); e.stopPropagation();
    setDragOver(false);
    const fileId = e.dataTransfer.getData("fileId");
    const folderId = e.dataTransfer.getData("folderId");
    if (fileId) {
      onMoveFile(parseInt(fileId), folder.folder_id);
      onFileStatus?.("moved", `File moved to "${folder.name}"`);
    }
    if (folderId && parseInt(folderId) !== folder.folder_id) {
      fetch(`http://localhost:5003/api/folders/${folderId}/move`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ parent_folder_id: folder.folder_id }),
      });
      onFileStatus?.("moved", `Folder moved to "${folder.name}"`);
    }
  };

  const handleRenameSubmit = () => {
    const newName = renameValue.trim();
    if (!newName || newName === folder.name) {
      setRenaming(false);
      return;
    }
    onRenameFolder(folder.folder_id, newName);
    setRenaming(false);
    onFileStatus?.("renamed", `Folder renamed to "${newName}"`);
  };

  const handleRenameKeyDown = (e) => {
    if (e.key === "Enter") handleRenameSubmit();
    if (e.key === "Escape") setRenaming(false);
  };

  const menuItems = [
    { icon: "📄", label: "New File", action: () => setShowDialog({ type: "newFile" }) },
    { icon: "📁", label: "New Subfolder", action: () => setShowDialog({ type: "newFolder" }) },
    "---",
    { icon: "✏️", label: "Rename folder", action: () => setRenaming(true) },
    "---",
    { icon: "🗑️", label: "Delete folder", danger: true, action: () => setShowDialog({ type: "deleteFolder" }) },
  ];

  return (
    <div>
      {/* Folder row */}
      <div
        draggable
        onDragStart={e => { e.dataTransfer.setData("folderId", folder.folder_id); }}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => !renaming && setOpen(p => !p)}
        onContextMenu={handleCtx}
        title={folder.name}
        style={{
          display: "flex", alignItems: "center", gap: "4px",
          padding: `6px 8px 6px ${12 + depth * 12}px`,
          borderRadius: "6px", cursor: renaming ? "text" : "pointer",
          background: dragOver ? "rgba(16,185,129,0.1)" : renaming ? "rgba(124,58,237,0.15)" : "transparent",
          border: `1px solid ${dragOver ? "rgba(16,185,129,0.3)" : renaming ? "#7c3aed" : "transparent"}`,
          transition: "all 0.15s ease", userSelect: "none",
          position: "relative",
        }}
        onMouseEnter={e => { if (!dragOver && !renaming) e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
        onMouseLeave={e => { if (!dragOver && !renaming) e.currentTarget.style.background = "transparent"; }}
      >
        {renaming ? (
          <>
            <span style={{ fontSize: "10px", color: "#5a5a78", transition: "transform 0.15s", transform: "rotate(0deg)" }}>▶</span>
            <span style={{ fontSize: "16px" }}>📂</span>
            <input
              ref={renameInputRef}
              type="text"
              value={renameValue}
              onChange={e => setRenameValue(e.target.value)}
              onBlur={handleRenameSubmit}
              onKeyDown={handleRenameKeyDown}
              onClick={e => e.stopPropagation()}
              style={{
                flex: 1, background: "#1a1a2e", border: "1px solid #3a3a55",
                borderRadius: "4px", padding: "2px 4px", color: "#c0c0e0",
                fontSize: "12px", fontFamily: "JetBrains Mono, monospace",
                outline: "none",
              }}
            />
          </>
        ) : (
          <>
            <span style={{ fontSize: "11px", color: "#5a5a78", transition: "transform 0.15s", transform: open ? "rotate(90deg)" : "rotate(0deg)", display: "inline-block" }}>▶</span>
            <span style={{ fontSize: "16px", flexShrink: 0 }}>{open ? "📂" : "📁"}</span>
            <span style={{ flex: 1, fontSize: "12px", color: "#d0d0f0", fontFamily: "JetBrains Mono, monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {folder.name}
            </span>
            <span style={{ fontSize: "10px", color: "#5a5a78", flexShrink: 0, marginRight: "4px" }}>{childFiles.length + childFolders.length}</span>
          </>
        )}
      </div>

      {/* Children */}
      {open && (
        <div style={{ borderLeft: "1px solid #2a2a40", marginLeft: `${20 + depth * 12}px` }}>
          {childFolders.map(sub => (
            <FolderItem
              key={sub.folder_id}
              folder={sub}
              files={files}
              folders={childFolders}
              allFolders={allFolders}
              activeFile={activeFile}
              onSelect={onSelect}
              onDeleteFile={onDeleteFile}
              onRenameFile={onRenameFile}
              onMoveFile={onMoveFile}
              onDeleteFolder={onDeleteFolder}
              onRenameFolder={onRenameFolder}
              onCreateFile={onCreateFile}
              onCreateFolder={onCreateFolder}
              depth={depth + 1}
            />
          ))}
          {childFiles.map(f => (
            <FileItem
              key={f.file_id}
              file={f}
              isActive={activeFile?.file_id === f.file_id}
              onSelect={onSelect}
              onDelete={onDeleteFile}
              onRename={onRenameFile}
              onMoveFile={onMoveFile}
              folders={allFolders}
            />
          ))}
        </div>
      )}

      {ctxMenu && <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={menuItems} onClose={() => setCtxMenu(null)} />}

      {/* Dialogs */}
      {showDialog?.type === "newFile" && (
        <Dialog
          title="New File"
          message={`Create a new file in "${folder.name}"`}
          input
          inputPlaceholder="e.g., index.js"
          onConfirm={name => {
            onCreateFile(name, "", folder.folder_id);
            setShowDialog(null);
            onFileStatus?.("created", `File "${name}" created`);
          }}
          onCancel={() => setShowDialog(null)}
        />
      )}
      {showDialog?.type === "newFolder" && (
        <Dialog
          title="New Folder"
          message={`Create a new folder in "${folder.name}"`}
          input
          inputPlaceholder="e.g., components"
          onConfirm={name => {
            onCreateFolder(name, folder.folder_id);
            setShowDialog(null);
            onFileStatus?.("created", `Folder "${name}" created`);
          }}
          onCancel={() => setShowDialog(null)}
        />
      )}
      {showDialog?.type === "deleteFolder" && (
        <Dialog
          title="Delete Folder"
          message={`Delete "${folder.name}"? Files inside will be moved to root.`}
          isDanger
          onConfirm={() => {
            onDeleteFolder(folder.folder_id);
            setShowDialog(null);
            onFileStatus?.("deleted", `Folder "${folder.name}" deleted`);
          }}
          onCancel={() => setShowDialog(null)}
        />
      )}
    </div>
  );
};

// ── Root Drop Zone ──
const RootDropZone = ({ children, onDrop }) => {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={e => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={e => {
        e.preventDefault(); setOver(false);
        const fileId = e.dataTransfer.getData("fileId");
        if (fileId) onDrop(parseInt(fileId), null);
      }}
      style={{ outline: over ? "1px dashed #7c3aed" : "none", borderRadius: "6px", minHeight: "20px" }}
    >
      {children}
    </div>
  );
};

// ── Main FileTree Component ──
const FileTree = ({ files, folders, roomId, activeFile, onSelectFile, onCreateFile, onDeleteFile, onRenameFile, onMoveFile, onCreateFolder, onDeleteFolder, onRenameFolder }) => {
  const [ctxMenu, setCtxMenu] = useState(null);
  const [showDialog, setShowDialog] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandAll, setExpandAll] = useState(false);
  const safeFiles = uniqueById(Array.isArray(files) ? files : [], "file_id");
  const safeFolders = uniqueById(Array.isArray(folders) ? folders : [], "folder_id");
  const rootFiles = safeFiles.filter(f => !f.folder_id);
  const rootFolders = safeFolders.filter(f => !f.parent_folder_id);

  const handleRootCtx = (e) => {
    if (e.target.tagName === "INPUT") return; // Don't show context menu when typing
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY });
  };

  // Filter files and folders based on search query
  const filterItems = (items, query) => {
    if (!query.trim()) return items;
    const lowerQuery = query.toLowerCase();
    return items.filter(item => {
      const name = item.filename || item.name || "";
      return name.toLowerCase().includes(lowerQuery);
    });
  };

  const filteredFiles = uniqueById(filterItems(safeFiles, searchQuery), "file_id");
  const filteredFolders = uniqueById(filterItems(safeFolders, searchQuery), "folder_id");
  const filteredRootFiles = filteredFiles.filter(f => !f.folder_id);
  const filteredRootFolders = filteredFolders.filter(f => !f.parent_folder_id);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Only handle shortcuts when not typing in an input
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

      if (e.ctrlKey && e.key === "n" && !e.shiftKey) {
        e.preventDefault();
        setShowDialog({ type: "newFile" });
      } else if (e.ctrlKey && e.shiftKey && e.key === "N") {
        e.preventDefault();
        setShowDialog({ type: "newFolder" });
      } else if (e.key === "?" || (e.ctrlKey && e.key === "/")) {
        e.preventDefault();
        setShowHelp(p => !p);
      } else if (e.ctrlKey && e.key === "f" && !e.shiftKey) {
        e.preventDefault();
        // Focus on search input
        const searchInput = document.querySelector("[data-filetree-search]");
        if (searchInput) searchInput.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const rootMenuItems = [
    { icon: "📄", label: "New File", action: () => setShowDialog({ type: "newFile" }) },
    { icon: "📁", label: "New Folder", action: () => setShowDialog({ type: "newFolder" }) },
  ];

  const hasResults = filteredFiles.length > 0 || filteredFolders.length > 0;
  const isFiltering = searchQuery.trim() !== "";

  return (
    <>
      <style>{`@keyframes fadeIn { from { opacity:0; transform: scale(0.96); } to { opacity:1; transform: scale(1); } }`}</style>
      
      {/* Search Bar */}
      <div style={{
        padding: "6px 4px", borderBottom: "1px solid #2a2a40",
        display: "flex", gap: "4px", alignItems: "center",
      }}>
        <input
          data-filetree-search
          type="text"
          placeholder="🔍 Search files..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          onContextMenu={e => e.stopPropagation()}
          style={{
            flex: 1, background: "#1a1a2e", border: "1px solid #2a2a40",
            borderRadius: "4px", padding: "4px 8px", color: "#c0c0e0",
            fontSize: "11px", fontFamily: "JetBrains Mono, monospace",
            outline: "none",
          }}
          onFocus={e => e.currentTarget.style.borderColor = "#7c3aed"}
          onBlur={e => e.currentTarget.style.borderColor = "#2a2a40"}
        />
        {isFiltering && (
          <button
            onClick={() => setSearchQuery("")}
            title="Clear search"
            style={{
              background: "transparent", border: "none", color: "#5a5a78",
              cursor: "pointer", fontSize: "12px", padding: "2px 4px",
            }}
          >
            ✕
          </button>
        )}
      </div>

      <div onContextMenu={handleRootCtx} style={{ flex: 1, overflowY: "auto", padding: "4px" }}>
        <RootDropZone onDrop={onMoveFile}>
          {isFiltering && !hasResults ? (
            <div style={{ textAlign: "center", color: "#3a3a55", fontSize: "12px", padding: "20px 10px" }}>
              <div style={{ fontSize: "24px", marginBottom: "6px" }}>🔍</div>
              <p>No files or folders match "{searchQuery}"</p>
            </div>
          ) : (
            <>
              {filteredRootFolders.map(folder => (
                <FolderItem
                  key={folder.folder_id}
                  folder={folder}
                  files={filteredFiles}
                  folders={filteredRootFolders}
                  allFolders={filteredFolders}
                  activeFile={activeFile}
                  onSelect={onSelectFile}
                  onDeleteFile={onDeleteFile}
                  onRenameFile={onRenameFile}
                  onMoveFile={onMoveFile}
                  onDeleteFolder={onDeleteFolder}
                  onRenameFolder={onRenameFolder}
                  onCreateFile={onCreateFile}
                  onCreateFolder={onCreateFolder}
                />
              ))}
              {filteredRootFiles.map(f => (
                <FileItem
                  key={f.file_id}
                  file={f}
                  isActive={activeFile?.file_id === f.file_id}
                  onSelect={onSelectFile}
                  onDelete={onDeleteFile}
                  onRename={onRenameFile}
                  onMoveFile={onMoveFile}
                  folders={filteredFolders}
                />
              ))}
            </>
          )}
        </RootDropZone>

        {!isFiltering && files.length === 0 && folders.length === 0 && (
          <div style={{ textAlign: "center", color: "#3a3a55", fontSize: "12px", padding: "20px 10px" }}>
            <div style={{ fontSize: "28px", marginBottom: "6px" }}>📂</div>
            Right-click to create a file or folder
            <div style={{ fontSize: "10px", marginTop: "8px", color: "#2a2a40" }}>Press ? for keyboard shortcuts</div>
          </div>
        )}
      </div>

      {ctxMenu && <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={rootMenuItems} onClose={() => setCtxMenu(null)} />}

      {/* Dialogs */}
      {showDialog?.type === "newFile" && (
        <Dialog
          title="New File"
          message="Create a new file in the root directory"
          input
          inputPlaceholder="e.g., index.js"
          onConfirm={name => {
            onCreateFile(name, "", null);
            setShowDialog(null);
          }}
          onCancel={() => setShowDialog(null)}
        />
      )}
      {showDialog?.type === "newFolder" && (
        <Dialog
          title="New Folder"
          message="Create a new folder in the root directory"
          input
          inputPlaceholder="e.g., components"
          onConfirm={name => {
            onCreateFolder(name, null);
            setShowDialog(null);
          }}
          onCancel={() => setShowDialog(null)}
        />
      )}

      {showHelp && <KeyboardHelp />}
    </>
  );
};

export default FileTree;