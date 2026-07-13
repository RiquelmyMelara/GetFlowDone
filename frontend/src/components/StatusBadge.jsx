import React from "react";

const config = {
  pending: { bg: "var(--warning-muted)", color: "var(--warning)", dot: "var(--warning)" },
  awaiting_approval: { bg: "var(--warning-muted)", color: "var(--warning)", dot: "var(--warning)" },
  running: { bg: "var(--info-muted)", color: "var(--info)", dot: "var(--info)" },
  completed: { bg: "var(--success-muted)", color: "var(--success)", dot: "var(--success)" },
  failed: { bg: "var(--danger-muted)", color: "var(--danger)", dot: "var(--danger)" },
  skipped: { bg: "var(--info-muted)", color: "var(--info)", dot: "var(--info)" },
};

// The dot pulses while a run is still in flight.
const IN_FLIGHT = new Set(["pending", "running", "awaiting_approval"]);

export default function StatusBadge({ status }) {
  const c = config[status] || config.pending;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "3px 10px 3px 8px",
        borderRadius: 9999,
        fontSize: "0.75rem",
        fontWeight: 600,
        background: c.bg,
        color: c.color,
        textTransform: "capitalize",
        letterSpacing: "0.01em",
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: c.dot,
          flexShrink: 0,
          animation: IN_FLIGHT.has(status) ? "pulse 2s ease-in-out infinite" : "none",
        }}
      />
      {String(status ?? "").replace(/_/g, " ")}
    </span>
  );
}
