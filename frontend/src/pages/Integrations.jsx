import React, { useEffect, useState } from "react";
import { api } from "../api";

const SERVICES = [
  {
    id: "stripe",
    name: "Stripe",
    desc: "Accept payments and trigger onboarding flows",
    color: "#635bff",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.918 3.757 7.11c0 4.46 2.72 5.735 5.652 6.843 2.378.866 3.247 1.54 3.247 2.587 0 .981-.779 1.575-2.181 1.575-1.87 0-4.74-.985-6.592-2.27l-.89 5.6C4.603 22.541 7.596 24 11.398 24c2.588 0 4.739-.631 6.271-1.87 1.655-1.344 2.574-3.31 2.574-5.77 0-4.583-2.764-5.879-6.267-7.21z" fill="currentColor"/></svg>
    ),
    fields: [
      { key: "stripeApiKey", label: "API Secret Key", placeholder: "sk_live_..." },
      { key: "stripeWebhookSecret", label: "Webhook Signing Secret", placeholder: "whsec_..." },
    ],
  },
  {
    id: "pandadoc",
    name: "PandaDoc",
    desc: "Automatically send contracts to new clients",
    color: "#4fbe5d",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
    ),
    fields: [
      { key: "pandadocApiKey", label: "API Key", placeholder: "Your PandaDoc API key" },
    ],
  },
  {
    id: "ghl",
    name: "GoHighLevel",
    desc: "Create CRM contacts, tags, and send emails",
    color: "#ff6b35",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
    ),
    fields: [
      { key: "ghlApiKey", label: "API Key", placeholder: "Your GHL API key" },
      { key: "ghlLocationId", label: "Location ID", placeholder: "Sub-account location ID" },
    ],
  },
  {
    id: "slack",
    name: "Slack",
    desc: "Get real-time notifications and approval prompts",
    color: "#e01e5a",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M14.5 10c-.83 0-1.5-.67-1.5-1.5v-5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5v5c0 .83-.67 1.5-1.5 1.5z"/><path d="M20.5 10H19V8.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/><path d="M9.5 14c.83 0 1.5.67 1.5 1.5v5c0 .83-.67 1.5-1.5 1.5S8 21.33 8 20.5v-5c0-.83.67-1.5 1.5-1.5z"/><path d="M3.5 14H5v1.5c0 .83-.67 1.5-1.5 1.5S2 16.33 2 15.5 2.67 14 3.5 14z"/><path d="M14 14.5c0-.83.67-1.5 1.5-1.5h5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5h-5c-.83 0-1.5-.67-1.5-1.5z"/><path d="M15.5 19H14v1.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5-.67-1.5-1.5-1.5z"/><path d="M10 9.5C10 10.33 9.33 11 8.5 11h-5C2.67 11 2 10.33 2 9.5S2.67 8 3.5 8h5c.83 0 1.5.67 1.5 1.5z"/><path d="M8.5 5H10V3.5C10 2.67 9.33 2 8.5 2S7 2.67 7 3.5 7.67 5 8.5 5z"/></svg>
    ),
    fields: [
      { key: "slackWebhookUrl", label: "Incoming Webhook URL", placeholder: "https://hooks.slack.com/services/..." },
    ],
  },
];

export default function Integrations() {
  const [values, setValues] = useState({});
  const [saved, setSaved] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getIntegrations()
      .then((data) => setSaved(data.integrations || {}))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (key, val) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const handleSave = async () => {
    const filledValues = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v.trim())
    );
    if (Object.keys(filledValues).length === 0) return;
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      await api.saveIntegrations(filledValues);
      setSuccess("Integrations saved successfully");
      setValues({});
      const data = await api.getIntegrations();
      setSaved(data.integrations || {});
      setTimeout(() => setSuccess(""), 3000);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const user = (() => {
    try { return JSON.parse(localStorage.getItem("gfd_user") || "{}"); } catch { return {}; }
  })();

  if (loading) {
    return (
      <div className="animate-in" style={{ padding: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} style={{ height: 120, borderRadius: "var(--radius-lg)", background: "var(--bg-card)", animation: "pulse 2s ease-in-out infinite", animationDelay: `${i * 150}ms` }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in">
      <div style={{ marginBottom: 8 }}>
        <h1 className="gfd-page-title">Integrations</h1>
        <p className="gfd-page-subtitle">Connect your services to automate client onboarding</p>
      </div>

      <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 14px", background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius)", marginBottom: 28, fontSize: "0.8rem" }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent-light)" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
        <span style={{ color: "var(--text-muted)" }}>Webhook URL:</span>
        <code style={{ color: "var(--accent-light)", fontFamily: "monospace", fontSize: "0.78rem" }}>
          /webhook/{user.userId?.slice(0, 8) || "..."}
        </code>
      </div>

      {error && (
        <div style={{ background: "var(--danger-muted)", color: "var(--danger)", padding: "10px 14px", borderRadius: "var(--radius)", fontSize: "0.85rem", marginBottom: 20, border: "1px solid rgba(239,68,68,0.15)" }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ background: "var(--success-muted)", color: "var(--success)", padding: "10px 14px", borderRadius: "var(--radius)", fontSize: "0.85rem", marginBottom: 20, border: "1px solid rgba(16,185,129,0.15)", display: "flex", alignItems: "center", gap: 8 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          {success}
        </div>
      )}

      <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 16, marginBottom: 28 }}>
        {SERVICES.map((svc) => {
          const isConnected = svc.fields.every((f) => saved[f.key] && saved[f.key] !== "");
          return (
            <div key={svc.id} className="gfd-card animate-in" style={{ position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", top: -30, right: -30, width: 100, height: 100, borderRadius: "50%", background: svc.color, opacity: 0.04 }} />

              <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16, position: "relative" }}>
                <div style={{
                  width: 42, height: 42, borderRadius: "var(--radius)", display: "flex",
                  alignItems: "center", justifyContent: "center",
                  background: `${svc.color}15`, color: svc.color,
                }}>
                  {svc.icon}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>{svc.name}</div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-faint)" }}>{svc.desc}</div>
                </div>
                <span style={{
                  display: "inline-flex", alignItems: "center", gap: 5,
                  padding: "3px 10px 3px 8px", borderRadius: 9999,
                  fontSize: "0.72rem", fontWeight: 600,
                  background: isConnected ? "var(--success-muted)" : "rgba(255,255,255,0.04)",
                  color: isConnected ? "var(--success)" : "var(--text-faint)",
                }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: isConnected ? "var(--success)" : "var(--text-faint)" }} />
                  {isConnected ? "Connected" : "Not set"}
                </span>
              </div>

              {svc.fields.map((f) => (
                <div key={f.key} style={{ marginBottom: 12 }}>
                  <label className="gfd-label">{f.label}</label>
                  <input
                    type="password"
                    placeholder={saved[f.key] || f.placeholder}
                    value={values[f.key] || ""}
                    onChange={(e) => handleChange(f.key, e.target.value)}
                    className="gfd-input"
                    autoComplete="off"
                  />
                </div>
              ))}
            </div>
          );
        })}
      </div>

      <button onClick={handleSave} disabled={saving} className="gfd-btn gfd-btn-primary" style={{ padding: "12px 32px" }}>
        {saving ? (
          <>
            <span style={{ width: 16, height: 16, border: "2px solid rgba(255,255,255,0.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.6s linear infinite", display: "inline-block" }} />
            Saving...
          </>
        ) : (
          <>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
            Save all integrations
          </>
        )}
      </button>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
