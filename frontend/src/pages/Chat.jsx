import React, { useState, useRef, useEffect } from "react";
import { api } from "../api";

export default function Chat() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hey! I'm your GetFlowDone agent. Ask me anything about your clients, contracts, or onboarding status. I can also trigger actions like checking contract signatures or re-sending emails.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const history = messages
        .filter((m) => m.role !== "system")
        .map((m) => ({ role: m.role, content: m.content }));

      const data = await api.chat(text, history);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply },
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Something went wrong: ${e.message}` },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="animate-in" style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 64px)" }}>
      <div style={{ marginBottom: 20 }}>
        <h1 className="gfd-page-title">Agent Chat</h1>
        <p className="gfd-page-subtitle">Talk to your AI onboarding assistant</p>
      </div>

      <div style={{
        flex: 1, display: "flex", flexDirection: "column",
        background: "var(--bg-surface)", border: "1px solid var(--border)",
        borderRadius: "var(--radius-lg)", overflow: "hidden",
        position: "relative",
      }}>
        <div style={{
          flex: 1, display: "flex", flexDirection: "column", gap: 4,
          overflowY: "auto", padding: "20px 20px 12px",
        }}>
          {messages.map((m, i) => (
            <div key={i} style={{
              display: "flex",
              justifyContent: m.role === "user" ? "flex-end" : "flex-start",
              marginBottom: 8,
              animation: "fadeIn 0.3s ease-out both",
              animationDelay: `${Math.min(i * 50, 200)}ms`,
            }}>
              {m.role === "assistant" && (
                <div style={{
                  width: 28, height: 28, borderRadius: 8, flexShrink: 0, marginRight: 10, marginTop: 2,
                  background: "linear-gradient(135deg, var(--accent), #7c3aed)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
                    <path d="M12 2a3 3 0 0 0-3 3v1a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/>
                    <path d="M19 10a7 7 0 0 1-14 0"/>
                    <line x1="12" y1="17" x2="12" y2="22"/>
                  </svg>
                </div>
              )}
              <div style={{
                maxWidth: "72%", padding: "10px 16px",
                borderRadius: m.role === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                background: m.role === "user"
                  ? "linear-gradient(135deg, var(--accent), #7c3aed)"
                  : "var(--bg-card)",
                color: m.role === "user" ? "#fff" : "var(--text)",
                border: m.role === "user" ? "none" : "1px solid var(--border)",
                fontSize: "0.875rem", lineHeight: 1.6, whiteSpace: "pre-wrap",
              }}>
                {m.content}
              </div>
            </div>
          ))}

          {loading && (
            <div style={{ display: "flex", gap: 10, marginBottom: 8, animation: "fadeIn 0.2s ease-out" }}>
              <div style={{
                width: 28, height: 28, borderRadius: 8, flexShrink: 0, marginTop: 2,
                background: "linear-gradient(135deg, var(--accent), #7c3aed)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
                  <path d="M12 2a3 3 0 0 0-3 3v1a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/>
                  <path d="M19 10a7 7 0 0 1-14 0"/>
                  <line x1="12" y1="17" x2="12" y2="22"/>
                </svg>
              </div>
              <div style={{
                padding: "12px 18px", borderRadius: "14px 14px 14px 4px",
                background: "var(--bg-card)", border: "1px solid var(--border)",
                display: "flex", gap: 5, alignItems: "center",
              }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent-light)", animation: "pulse 1.4s ease-in-out infinite" }} />
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent-light)", animation: "pulse 1.4s ease-in-out 0.2s infinite" }} />
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent-light)", animation: "pulse 1.4s ease-in-out 0.4s infinite" }} />
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        <div style={{
          padding: "12px 16px", borderTop: "1px solid var(--border)",
          background: "var(--bg-card)", display: "flex", gap: 10, alignItems: "flex-end",
        }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about clients, contracts, or trigger actions..."
            rows={1}
            className="gfd-input"
            style={{
              flex: 1, resize: "none", border: "1px solid var(--border)",
              borderRadius: "var(--radius)", background: "var(--bg-input)",
              minHeight: 42, maxHeight: 120,
            }}
          />
          <button
            onClick={send}
            disabled={loading || !input.trim()}
            className="gfd-btn gfd-btn-primary"
            style={{ padding: "10px 18px", flexShrink: 0 }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13"/>
              <polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
