import { useState, useRef, useEffect } from "react";
import {
  Bot,
  MessageSquare,
  History,
  Lightbulb,
  Bug,
  Sparkles,
  Send,
  ChevronDown,
  ChevronUp,
  Trash2,
  UserRound,
  Loader2,
} from "lucide-react";
import { API_URL } from '../config.js';

const HISTORY_KEY = "ai_chat_history";
const MAX_HISTORY = 50;

const AiPanel = ({ code, roomId, embedded = false }) => {
  const [isOpen, setIsOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("chat");
  const [messages, setMessages] = useState([
    {
      role: "ai",
      text: "Hi! I can explain, fix, improve, or generate code from your prompt.",
      ts: Date.now(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const bottomRef = useRef(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      setHistory(saved);
    } catch {
      setHistory([]);
    }
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const saveToHistory = (userMsg, aiReply) => {
    const entry = {
      id: Date.now(),
      ts: Date.now(),
      userMsg,
      aiReply: aiReply.slice(0, 240),
      roomId,
    };
    setHistory((prev) => {
      const updated = [entry, ...prev].slice(0, MAX_HISTORY);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const sendMessage = async (action = "chat", customQuestion = null) => {
    const question = customQuestion || input.trim();
    if (!question && action === "chat") return;

    const userText = customQuestion || input;
    setMessages((prev) => [...prev, { role: "user", text: userText, ts: Date.now() }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/ai/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ question, code, action }),
      });
      const data = await res.json();
      const reply = data.reply || data.error || "No response";
      setMessages((prev) => [...prev, { role: "ai", text: reply, ts: Date.now() }]);
      saveToHistory(userText, reply);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: "Failed to reach AI. Check backend server status.", ts: Date.now() },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = () => {
    localStorage.removeItem(HISTORY_KEY);
    setHistory([]);
  };

  const loadHistoryEntry = (entry) => {
    setMessages((prev) => [
      ...prev,
      { role: "user", text: `[Recalled] ${entry.userMsg}`, ts: Date.now() },
      { role: "ai", text: entry.aiReply + (entry.aiReply.length >= 240 ? "..." : ""), ts: Date.now() },
    ]);
    setActiveTab("chat");
  };

  const formatTime = (ts) => new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const formatDate = (ts) => {
    const d = new Date(ts);
    const today = new Date();
    if (d.toDateString() === today.toDateString()) return "Today";
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  const quickActions = [
    { label: "Explain", action: "explain", prompt: "Explain the current code", Icon: Lightbulb },
    { label: "Fix Bugs", action: "fix", prompt: "Fix bugs in the current code", Icon: Bug },
    { label: "Improve", action: "improve", prompt: "Suggest improvements", Icon: Sparkles },
  ];

  const content = (
    <>
      <div style={{ display: "flex", gap: "6px", padding: "8px 10px 0" }}>
        <button
          style={{
            flex: 1,
            padding: "6px 8px",
            borderRadius: "6px",
            border: `1px solid ${activeTab === "chat" ? "var(--accent)" : "transparent"}`,
            background: activeTab === "chat" ? "rgba(255,255,255,0.12)" : "transparent",
            color: activeTab === "chat" ? "var(--accent)" : "var(--text-muted)",
            fontSize: "11px",
            cursor: "pointer",
          }}
          onClick={() => setActiveTab("chat")}
        >
          <MessageSquare size={14} style={{ marginRight: 6, verticalAlign: "text-bottom" }} />
          Chat
        </button>
        <button
          style={{
            flex: 1,
            padding: "6px 8px",
            borderRadius: "6px",
            border: `1px solid ${activeTab === "history" ? "var(--accent)" : "transparent"}`,
            background: activeTab === "history" ? "rgba(255,255,255,0.12)" : "transparent",
            color: activeTab === "history" ? "var(--accent)" : "var(--text-muted)",
            fontSize: "11px",
            cursor: "pointer",
          }}
          onClick={() => setActiveTab("history")}
        >
          <History size={14} style={{ marginRight: 6, verticalAlign: "text-bottom" }} />
          History {history.length > 0 ? `(${history.length})` : ""}
        </button>
      </div>

      {activeTab === "chat" ? (
        <>
          <div style={{ display: "flex", gap: 6, padding: "8px 10px", flexWrap: "wrap" }}>
            {quickActions.map(({ label, action, prompt, Icon }) => (
              <button
                key={action}
                style={{
                  padding: "4px 8px",
                  borderRadius: "5px",
                  border: "1px solid var(--border)",
                  background: "var(--bg-tertiary)",
                  color: "var(--text-secondary)",
                  fontSize: "11px",
                  cursor: "pointer",
                }}
                onClick={() => sendMessage(action, prompt)}
                disabled={loading}
              >
                <Icon size={13} style={{ marginRight: 5, verticalAlign: "text-bottom" }} />
                {label}
              </button>
            ))}
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "0 10px 8px", display: "flex", flexDirection: "column", gap: 6 }}>
            {messages.map((msg, idx) => (
              <div key={idx} style={{ display: "flex", flexDirection: "column", alignItems: msg.role === "user" ? "flex-end" : "flex-start" }}>
                <div
                  style={{
                    padding: "8px 10px",
                    borderRadius: msg.role === "user" ? "12px 12px 2px 12px" : "12px 12px 12px 2px",
                    maxWidth: "96%",
                    fontSize: "12px",
                    lineHeight: "1.5",
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                    background:
                      msg.role === "user"
                        ? "linear-gradient(135deg, var(--accent), var(--accent-light))"
                        : "var(--bg-tertiary)",
                    color: msg.role === "user" ? "#000000" : "var(--text-primary)",
                    border: msg.role === "user" ? "none" : "1px solid var(--border)",
                  }}
                >
                  {msg.text}
                </div>
                <span style={{ marginTop: 2, fontSize: 9, color: "var(--text-muted)" }}>{formatTime(msg.ts)}</span>
              </div>
            ))}
            {loading && (
              <div style={{ color: "var(--text-muted)", fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}>
                <Loader2 size={14} className="spin" /> Thinking...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div style={{ display: "flex", gap: 6, padding: "8px 10px 10px", borderTop: "1px solid var(--border)" }}>
            <input
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: 6,
                border: "1px solid var(--border)",
                background: "var(--bg-tertiary)",
                color: "var(--text-primary)",
                fontSize: 12,
              }}
              type="text"
              placeholder="Ask anything about current code"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMessage("chat")}
              disabled={loading}
            />
            <button
              style={{
                padding: "8px 10px",
                borderRadius: 6,
                border: "none",
                background: loading ? "var(--border)" : "var(--accent)",
                color: loading ? "var(--text-muted)" : "#000000",
                cursor: loading ? "not-allowed" : "pointer",
              }}
              onClick={() => sendMessage("chat")}
              disabled={loading}
              aria-label="Send message"
            >
              <Send size={14} />
            </button>
          </div>
        </>
      ) : (
        <div style={{ flex: 1, overflowY: "auto", padding: "8px 10px", display: "flex", flexDirection: "column", gap: 6 }}>
          {history.length === 0 ? (
            <div style={{ color: "var(--text-muted)", fontSize: 12, textAlign: "center", marginTop: 20 }}>
              No chat history yet.
            </div>
          ) : (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <span style={{ fontSize: 10, color: "var(--text-muted)" }}>{history.length} saved conversation(s)</span>
                <button
                  onClick={clearHistory}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#dc2626",
                    cursor: "pointer",
                    fontSize: 11,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <Trash2 size={12} /> Clear
                </button>
              </div>

              {history.map((entry) => (
                <button
                  key={entry.id}
                  onClick={() => loadHistoryEntry(entry)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "8px 10px",
                    borderRadius: 6,
                    border: "1px solid var(--border)",
                    background: "var(--bg-tertiary)",
                    color: "var(--text-primary)",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <UserRound size={12} style={{ marginRight: 4, verticalAlign: "text-bottom" }} />
                    {entry.userMsg}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <Bot size={12} style={{ marginRight: 4, verticalAlign: "text-bottom" }} />
                    {entry.aiReply}
                  </div>
                  <div style={{ marginTop: 2, fontSize: 9, color: "var(--border-light)" }}>
                    {formatDate(entry.ts)} · {formatTime(entry.ts)}
                  </div>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </>
  );

  return (
    <div
      style={{
        borderTop: embedded ? "none" : "1px solid var(--border)",
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: 0,
        background: "var(--bg-primary)",
      }}
    >
      {!embedded && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--accent-light)", fontSize: 12, fontWeight: 600 }}>
            <Bot size={14} /> AI Assistant
            {history.length > 0 && (
              <span style={{ fontSize: 9, background: "var(--accent)", color: "#000000", padding: "1px 5px", borderRadius: 8 }}>
                {history.length}
              </span>
            )}
          </div>
          <button
            onClick={() => setIsOpen((p) => !p)}
            style={{ border: "none", background: "none", color: "var(--text-muted)", cursor: "pointer", padding: 2 }}
            aria-label={isOpen ? "Collapse assistant" : "Expand assistant"}
          >
            {isOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>
      )}

      {(embedded || isOpen) && content}
      <style>{`.spin { animation: spin 0.8s linear infinite; } @keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

export default AiPanel;
