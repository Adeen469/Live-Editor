import { useState, useEffect, useRef } from "react";
import {
  Zap,
  Bot,
  Search,
  Brain,
  ChevronLeft,
  ChevronRight,
  Play,
  Loader2,
} from "lucide-react";
import AiPanel from "./AiPanel";
import { API_URL } from '../config.js';

 const AIAgent = ({
  code,
  language,
  files,
  roomId,
  onCreateFile,
  onDeleteFile,
  onRenameFile,
  onUpdateFile,
}) => {
  const [agentOpen, setAgentOpen] = useState(true);
  const [promptInput, setPromptInput] = useState("");
  const [agentLoading, setAgentLoading] = useState(false);
  const [plan, setPlan] = useState(null);
  const [planError, setPlanError] = useState("");
  const [appliedActions, setAppliedActions] = useState({});
  const [confirmState, setConfirmState] = useState({});
  const [analysis, setAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [autoMode, setAutoMode] = useState(false);
  const [activeSection, setActiveSection] = useState("agent"); // agent | assistant | analyzer
  const debounceRef = useRef(null);

  useEffect(() => {
    if (!autoMode || !code || code === "// Select a file to start coding") return;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runAnalysis(), 3000);
    return () => clearTimeout(debounceRef.current);
  }, [code, autoMode]);

  const runAnalysis = async () => {
    if (!code || analysisLoading) return;
    setAnalysisLoading(true);
    setAnalysis(null);
    try {
      const res = await fetch(`${API_URL}/api/ai/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code, language }),
      });
      const data = await res.json();
      setAnalysis(data.analysis || "No analysis returned.");
    } catch {
      setAnalysis("Failed to reach AI server.");
    } finally {
      setAnalysisLoading(false);
    }
  };

  const runAgent = async () => {
    if (!promptInput.trim() || agentLoading) return;
    setAgentLoading(true);
    setPlan(null);
    setPlanError("");
    setAppliedActions({});
    setConfirmState({});

    try {
      const res = await fetch(`${API_URL}/api/ai/agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          prompt: promptInput,
          files: files.map((f) => ({ file_id: f.file_id, filename: f.filename, content: f.content || "" })),
          language,
        }),
      });

      let data = null;
      const text = await res.text();
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }

      if (!res.ok) {
        setPlanError(`Server error (${res.status}): ${data && data.error ? data.error : text}`);
      } else if (data && data.error) {
        setPlanError(data.error);
      } else {
        setPlan((data && data.actions) || []);
      }
    } catch (err) {
      setPlanError(`Failed to reach AI server: ${err.message}`);
    } finally {
      setAgentLoading(false);
    }
  };

  const markApplied = (idx, msg) => setAppliedActions((prev) => ({ ...prev, [idx]: msg }));

  const applyAction = async (action, idx) => {
    if (action.type === "delete") {
      setConfirmState((prev) => ({ ...prev, [idx]: "delete" }));
      return;
    }
    if (action.type === "rename") {
      setConfirmState((prev) => ({ ...prev, [idx]: "rename" }));
      return;
    }

    try {
      if (action.type === "edit") {
        await onUpdateFile(action.file_id, action.content);
        markApplied(idx, "Applied");
      } else if (action.type === "create") {
        await onCreateFile(action.filename, action.content || "");
        markApplied(idx, "Created");
      }
    } catch {
      markApplied(idx, "Failed");
    }
  };

  const applyAll = async () => {
    if (!plan) return;
    for (let i = 0; i < plan.length; i++) {
      if (!appliedActions[i] && confirmState[i] !== "delete" && confirmState[i] !== "rename") {
        await applyAction(plan[i], i);
      }
    }
  };

  const confirmDelete = async (action, idx) => {
    try {
      await onDeleteFile(action.file_id);
      markApplied(idx, "Deleted");
    } catch {
      markApplied(idx, "Failed");
    }
    setConfirmState((prev) => ({ ...prev, [idx]: null }));
  };

  const confirmRename = async (action, idx) => {
    try {
      await onRenameFile(action.file_id, action.newFilename);
      markApplied(idx, "Renamed");
    } catch {
      markApplied(idx, "Failed");
    }
    setConfirmState((prev) => ({ ...prev, [idx]: null }));
  };

  const actionMeta = (type) => {
    const map = {
      edit: { color: "#ffffff", label: "EDIT" },
      create: { color: "#059669", label: "CREATE" },
      delete: { color: "#dc2626", label: "DELETE" },
      rename: { color: "#d97706", label: "RENAME" },
    };
    return map[type] || { color: "#a3a3a3", label: String(type || "ACTION").toUpperCase() };
  };

  const C = {
    bg: "#0a0a0a",
    card: "#171717",
    border: "#262626",
    borderLight: "#525252",
    accent: "#ffffff",
    accentHover: "#e5e5e5",
    textPrimary: "#ffffff",
    textSecondary: "#a3a3a3",
    textMuted: "#737373",
    inputBg: "#171717",
  };

  const tabBtn = (active) => ({
    flex: 1,
    padding: "6px 8px",
    fontSize: "12px",
    fontWeight: "400",
    background: "transparent",
    border: "none",
    borderBottom: `2px solid ${active ? C.accent : "transparent"}`,
    color: active ? "#ffffff" : C.textPrimary,
    cursor: "pointer",
    transition: "color 0.1s, border-bottom 0.1s",
  });

  const fullBtn = (bg, disabled) => ({
    width: "100%",
    padding: "6px 12px",
    background: disabled ? C.inputBg : C.accent,
    color: disabled ? "#737373" : "#000000",
    border: "none",
    borderRadius: "8px",
    cursor: disabled ? "not-allowed" : "pointer",
    fontSize: "13px",
    fontWeight: "400",
    transition: "background 0.1s",
  });

  return (
    <div
      style={{
        width: agentOpen ? "340px" : "44px",
        minWidth: agentOpen ? "340px" : "44px",
        background: C.bg,
        borderLeft: `1px solid ${C.border}`,
        display: "flex",
        flexDirection: "column",
        transition: "width 0.25s ease, min-width 0.25s ease",
        overflow: "hidden",
        height: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: agentOpen ? "space-between" : "center",
          padding: "8px 12px",
          background: C.bg,
          flexShrink: 0,
          borderBottom: `1px solid ${C.border}`,
        }}
      >
        {agentOpen && (
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: C.textPrimary }}>
              Dev
            </span>
          </div>
        )}

        <button
          onClick={() => setAgentOpen((p) => !p)}
          style={{ background: "none", border: "none", color: C.textPrimary, cursor: "pointer", padding: "2px", lineHeight: 1 }}
          title={agentOpen ? "Collapse" : "Expand"}
        >
          {agentOpen ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {agentOpen && (
        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", minHeight: 0 }}>
          <div style={{ display: "flex", margin: "0 12px", borderBottom: `1px solid ${C.border}` }}>
            <button style={tabBtn(activeSection === "agent")} onClick={() => setActiveSection("agent")}>
              Agent
            </button>
            <button style={tabBtn(activeSection === "assistant")} onClick={() => setActiveSection("assistant")}>
              Chat
            </button>
            <button style={tabBtn(activeSection === "analyzer")} onClick={() => setActiveSection("analyzer")}>
              Review
            </button>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: activeSection === "assistant" ? 0 : "12px", display: "flex", flexDirection: "column", gap: "16px" }}>
            {activeSection === "agent" && (
              <>
                <div style={{
                  position: "relative",
                  borderRadius: "8px",
                  border: `1px solid ${C.border}`,
                  background: C.inputBg,
                  display: "flex",
                  flexDirection: "column"
                }}>
                  <textarea
                    rows={4}
                    placeholder='Ask Dev to change files... (Ctrl+Enter to run)'
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && e.ctrlKey && runAgent()}
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      background: "transparent",
                      color: C.textPrimary,
                      border: "none",
                      outline: "none",
                      fontSize: "13px",
                      resize: "vertical",
                      boxSizing: "border-box",
                      fontFamily: "inherit"
                    }}
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 8px", borderTop: `1px solid ${C.border}` }}>
                    <span style={{ fontSize: "11px", color: C.textSecondary }}>File context included</span>
                    <button
                      onClick={runAgent}
                      disabled={agentLoading}
                      style={{
                         background: "none",
                         border: "none",
                         color: agentLoading ? C.textMuted : C.textPrimary,
                         cursor: agentLoading ? "not-allowed" : "pointer",
                         padding: "4px"
                      }}
                    >
                      {agentLoading ? <Loader2 size={14} className="spin" /> : <Play size={14} />}
                    </button>
                  </div>
                </div>

                {planError && (
                  <div style={{ padding: "8px", fontSize: "12px", color: "#f14c4c", borderLeft: "3px solid #f14c4c", background: "rgba(241, 76, 76, 0.1)" }}>
                    {planError}
                  </div>
                )}

                {plan && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "12px", fontWeight: "600", color: C.textPrimary }}>
                        Proposed Changes ({plan.length})
                      </span>
                      {plan.length > 1 && (
                        <button
                          onClick={applyAll}
                          style={{
                            background: "transparent",
                            border: `1px solid ${C.border}`,
                            color: C.textPrimary,
                            borderRadius: "8px",
                            padding: "2px 8px",
                            fontSize: "11px",
                            cursor: "pointer"
                          }}
                        >
                          Apply All
                        </button>
                      )}
                    </div>

                    {plan.length === 0 && <p style={{ fontSize: "12px", color: C.textSecondary }}>No changes needed.</p>}

                    {plan.map((action, idx) => {
                      const meta = actionMeta(action.type);
                      return (
                        <div
                          key={idx}
                          style={{
                            background: C.card,
                            border: `1px solid ${C.border}`,
                            borderLeft: `3px solid ${meta.color}`,
                            padding: "8px 10px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "8px"
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                            <span style={{ color: meta.color, fontWeight: "600", fontSize: "11px" }}>{meta.label}</span>
                            <span style={{ color: C.textSecondary, fontSize: "11px", fontFamily: "monospace" }}>
                              {action.filename}
                              {action.newFilename ? ` -> ${action.newFilename}` : ""}
                            </span>
                          </div>

                          {action.reason && (
                            <p style={{ color: C.textPrimary, fontSize: "12px", lineHeight: "1.4", margin: 0 }}>{action.reason}</p>
                          )}

                          {(action.type === "edit" || action.type === "create") && action.content && (
                            <div
                              style={{
                                background: C.inputBg,
                                padding: "8px",
                                fontSize: "12px",
                                color: "#d4d4d4",
                                whiteSpace: "pre-wrap",
                                wordBreak: "break-all",
                                maxHeight: "150px",
                                overflowY: "auto",
                                fontFamily: "Consolas, 'Courier New', monospace",
                                border: `1px solid ${C.border}`,
                              }}
                            >
                              {action.content.slice(0, 350)}
                              {action.content.length > 350 ? "\n..." : ""}
                            </div>
                          )}

                          {appliedActions[idx] ? (
                            <p style={{ color: "#73c991", fontWeight: "600", fontSize: "12px", margin: 0 }}>{appliedActions[idx]}</p>
                          ) : confirmState[idx] === "delete" ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                              <p style={{ color: "#f14c4c", fontSize: "12px", margin: 0 }}>
                                Delete <strong>{action.filename}</strong>?
                              </p>
                              <div style={{ display: "flex", gap: "8px" }}>
                                <button onClick={() => confirmDelete(action, idx)} style={{ ...fullBtn("#f14c4c", false), width: "auto" }}>
                                  Delete
                                </button>
                                <button onClick={() => setConfirmState((p) => ({ ...p, [idx]: null }))} style={{ ...fullBtn(C.inputBg, false), width: "auto", color: C.textPrimary }}>
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : confirmState[idx] === "rename" ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                              <p style={{ color: "#cca700", fontSize: "12px", margin: 0 }}>
                                Rename to <strong>{action.newFilename}</strong>?
                              </p>
                              <div style={{ display: "flex", gap: "8px" }}>
                                <button onClick={() => confirmRename(action, idx)} style={{ ...fullBtn("#cca700", false), width: "auto" }}>
                                  Rename
                                </button>
                                <button onClick={() => setConfirmState((p) => ({ ...p, [idx]: null }))} style={{ ...fullBtn(C.inputBg, false), width: "auto", color: C.textPrimary }}>
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: "flex", justifyContent: "flex-end" }}>
                              <button onClick={() => applyAction(action, idx)} style={{ ...fullBtn(meta.color, false), width: "auto", padding: "4px 12px", fontSize: "11px" }}>
                                Apply
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {activeSection === "assistant" && <AiPanel code={code} roomId={roomId} embedded />}

            {activeSection === "analyzer" && (
              <>
                <p style={{ fontSize: 11, color: C.textMuted }}>Analyze current file for bugs, performance, and security issues.</p>

                <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", background: C.card, borderRadius: 7, border: `1px solid ${C.border}` }}>
                  <button
                    onClick={() => setAutoMode((p) => !p)}
                    style={{
                      width: 36,
                      height: 20,
                      background: autoMode ? "linear-gradient(135deg, var(--accent), var(--accent-light))" : C.border,
                      borderRadius: 10,
                      cursor: "pointer",
                      border: "none",
                      position: "relative",
                      flexShrink: 0,
                    }}
                    aria-label="Toggle auto analyze"
                  >
                    <span
                      style={{
                        width: 14,
                        height: 14,
                        background: "#fff",
                        borderRadius: "50%",
                        position: "absolute",
                        top: 3,
                        left: autoMode ? 19 : 3,
                        transition: "left 0.2s",
                      }}
                    />
                  </button>

                  <div>
                    <p style={{ fontSize: 12, color: autoMode ? C.accentLight : C.textSecondary, fontWeight: 500 }}>
                      {autoMode ? "Auto-watch enabled" : "Auto-watch"}
                    </p>
                    {autoMode && <p style={{ fontSize: 10, color: C.textMuted }}>Runs 3 seconds after typing stops.</p>}
                  </div>
                </div>

                <button onClick={runAnalysis} disabled={analysisLoading} style={{ ...fullBtn("linear-gradient(135deg, var(--accent), var(--accent-light))", analysisLoading), color: analysisLoading ? C.textMuted : "#000000" }}>
                  {analysisLoading ? "Analyzing..." : "Analyze Current File"}
                </button>

                {(analysisLoading || analysis) && (
                  <div
                    style={{
                      background: C.card,
                      border: `1px solid ${C.border}`,
                      borderRadius: 8,
                      padding: 12,
                      fontSize: 12,
                      color: C.textPrimary,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      lineHeight: "1.7",
                      maxHeight: 350,
                      overflowY: "auto",
                    }}
                  >
                    {analysisLoading ? "AI is reviewing your code..." : analysis}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <style>{`.spin { animation: spin 0.8s linear infinite; } @keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

export default AIAgent;
