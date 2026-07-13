import React, { useEffect, useState } from "react";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";

export default function Dashboard() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getOnboardingLog()
      .then((data) => setLogs(data.logs || []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const now = new Date();
  const thisMonth = logs.filter((l) => {
    const d = new Date(l.createdAt);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  const stats = [
    {
      label: "Onboarded",
      value: thisMonth.length,
      sub: "this month",
      color: "var(--accent)",
      bg: "var(--accent-muted)",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
      ),
    },
    {
      label: "Completed",
      value: thisMonth.filter((l) => l.status === "completed").length,
      sub: "successful",
      color: "var(--success)",
      bg: "var(--success-muted)",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
      ),
    },
    {
      label: "Pending",
      value: thisMonth.filter((l) => l.status === "pending").length,
      sub: "awaiting action",
      color: "var(--warning)",
      bg: "var(--warning-muted)",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
      ),
    },
    {
      label: "Failed",
      value: thisMonth.filter((l) => l.status === "failed").length,
      sub: "need attention",
      color: "var(--danger)",
      bg: "var(--danger-muted)",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="animate-in" style={{ padding: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ height: 60, borderRadius: "var(--radius)", background: "var(--bg-card)", animation: "pulse 2s ease-in-out infinite", animationDelay: `${i * 200}ms` }} />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="animate-in" style={{ color: "var(--danger)", padding: 20 }}>
        {error}
      </div>
    );
  }

  return (
    <div className="animate-in">
      <div style={{ marginBottom: 32 }}>
        <h1 className="gfd-page-title">Dashboard</h1>
        <p className="gfd-page-subtitle">Monitor your client onboarding activity</p>
      </div>

      <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 40 }}>
        {stats.map((s) => (
          <div key={s.label} className="gfd-card animate-in" style={{ position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: -20, right: -20, width: 80, height: 80, borderRadius: "50%", background: s.bg, opacity: 0.5 }} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, position: "relative" }}>
              <div style={{ width: 36, height: 36, borderRadius: "var(--radius)", background: s.bg, display: "flex", alignItems: "center", justifyContent: "center", color: s.color }}>
                {s.icon}
              </div>
            </div>
            <div style={{ fontSize: "2rem", fontWeight: 700, color: s.color, lineHeight: 1, position: "relative" }}>
              {s.value}
            </div>
            <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-secondary)", marginTop: 4 }}>
              {s.label}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-faint)", marginTop: 2 }}>
              {s.sub}
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <h2 style={{ fontSize: "1.1rem", fontWeight: 600, color: "var(--text)" }}>Recent Activity</h2>
        <span style={{ fontSize: "0.8rem", color: "var(--text-faint)" }}>
          {logs.length} total record{logs.length !== 1 ? "s" : ""}
        </span>
      </div>

      {logs.length === 0 ? (
        <div className="gfd-card" style={{ textAlign: "center", padding: "60px 24px" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: 12, opacity: 0.3 }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" style={{ opacity: 0.4 }}>
              <rect x="2" y="3" width="20" height="18" rx="2" />
              <path d="M8 7h8M8 11h6M8 15h4" />
            </svg>
          </div>
          <div style={{ fontSize: "0.95rem", fontWeight: 500, color: "var(--text-secondary)", marginBottom: 6 }}>
            No onboarding activity yet
          </div>
          <div style={{ fontSize: "0.85rem", color: "var(--text-faint)", maxWidth: 340, margin: "0 auto" }}>
            Once clients pay via Stripe, their onboarding events will appear here in real time.
          </div>
        </div>
      ) : (
        <div className="gfd-card" style={{ padding: 0, overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                {["Client", "Product", "Status", "Steps", "Date"].map((h) => (
                  <th key={h} style={{
                    textAlign: "left", padding: "14px 20px",
                    borderBottom: "1px solid var(--border)",
                    fontSize: "0.75rem", fontWeight: 600, color: "var(--text-faint)",
                    textTransform: "uppercase", letterSpacing: "0.06em",
                    background: "rgba(255,255,255,0.01)",
                  }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {logs.map((log, i) => {
                const steps = log.steps ?? [];
                return (
                  <tr key={log.logId} style={{ transition: "background var(--transition)" }}
                    onMouseEnter={(e) => e.currentTarget.style.background = "var(--bg-hover)"}
                    onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                    <td style={{ padding: "14px 20px", borderBottom: "1px solid var(--border-subtle)" }}>
                      <div style={{ fontWeight: 500, fontSize: "0.9rem" }}>{log.clientName || "Unknown"}</div>
                      <div style={{ fontSize: "0.78rem", color: "var(--text-faint)", marginTop: 2 }}>{log.clientEmail}</div>
                    </td>
                    <td style={{ padding: "14px 20px", borderBottom: "1px solid var(--border-subtle)", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                      <code style={{ fontSize: "0.78rem", background: "var(--bg-input)", padding: "2px 6px", borderRadius: 4 }}>
                        {log.stripeProductId?.slice(0, 18) || "-"}
                      </code>
                    </td>
                    <td style={{ padding: "14px 20px", borderBottom: "1px solid var(--border-subtle)" }}>
                      <StatusBadge status={log.status} />
                    </td>
                    <td style={{ padding: "14px 20px", borderBottom: "1px solid var(--border-subtle)", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                      <span style={{ fontWeight: 600 }}>{steps.length}</span>
                      <span style={{ color: "var(--text-faint)" }}> / 5</span>
                    </td>
                    <td style={{ padding: "14px 20px", borderBottom: "1px solid var(--border-subtle)", fontSize: "0.83rem", color: "var(--text-faint)" }}>
                      {new Date(log.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
