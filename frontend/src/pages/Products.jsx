import React, { useEffect, useState } from "react";
import { api } from "../api";

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(null);
  const [edits, setEdits] = useState({});
  const [savedMsg, setSavedMsg] = useState(null);

  useEffect(() => {
    api
      .getProducts()
      .then((data) => setProducts(data.products || []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleEdit = (productId, field, value) => {
    setEdits((prev) => ({
      ...prev,
      [productId]: { ...prev[productId], [field]: value },
    }));
  };

  const handleSave = async (product) => {
    const overrides = edits[product.stripeProductId] || {};
    const payload = {
      stripeProductId: product.stripeProductId,
      productName: product.productName,
      contractTemplateId: overrides.contractTemplateId ?? product.contractTemplateId,
      ghlTag: overrides.ghlTag ?? product.ghlTag,
      approvalMode: overrides.approvalMode ?? product.approvalMode,
      welcomeEmailTemplateId: overrides.welcomeEmailTemplateId ?? product.welcomeEmailTemplateId,
    };
    setSaving(product.stripeProductId);
    try {
      await api.configureProduct(payload);
      setProducts((prev) =>
        prev.map((p) =>
          p.stripeProductId === product.stripeProductId ? { ...p, ...payload, configured: true } : p
        )
      );
      setEdits((prev) => { const c = { ...prev }; delete c[product.stripeProductId]; return c; });
      setSavedMsg(product.stripeProductId);
      setTimeout(() => setSavedMsg(null), 2000);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="animate-in">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: 16, marginTop: 60 }}>
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ height: 300, borderRadius: "var(--radius-lg)", background: "var(--bg-card)", animation: "pulse 2s ease-in-out infinite", animationDelay: `${i * 150}ms` }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in">
      <div style={{ marginBottom: 32 }}>
        <h1 className="gfd-page-title">Products</h1>
        <p className="gfd-page-subtitle">Configure onboarding flows for each Stripe product</p>
      </div>

      {error && (
        <div style={{ background: "var(--danger-muted)", color: "var(--danger)", padding: "10px 14px", borderRadius: "var(--radius)", fontSize: "0.85rem", marginBottom: 20, border: "1px solid rgba(239,68,68,0.15)" }}>
          {error}
        </div>
      )}

      {products.length === 0 ? (
        <div className="gfd-card" style={{ textAlign: "center", padding: "60px 24px" }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--text-faint)" strokeWidth="1.2" style={{ marginBottom: 16, opacity: 0.4 }}>
            <path d="m16.5 9.4-9-5.19M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
            <polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
          </svg>
          <div style={{ fontSize: "0.95rem", fontWeight: 500, color: "var(--text-secondary)", marginBottom: 6 }}>No products found</div>
          <div style={{ fontSize: "0.85rem", color: "var(--text-faint)", maxWidth: 380, margin: "0 auto" }}>
            Make sure your Stripe API key is connected and you have active products in your Stripe account.
          </div>
        </div>
      ) : (
        <div className="stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: 16 }}>
          {products.map((p) => {
            const e = edits[p.stripeProductId] || {};
            const approvalMode = e.approvalMode ?? p.approvalMode;
            const isSaving = saving === p.stripeProductId;
            const justSaved = savedMsg === p.stripeProductId;

            return (
              <div key={p.stripeProductId} className="gfd-card animate-in" style={{ position: "relative" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 20 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "1rem" }}>{p.productName || "Unnamed Product"}</div>
                    <code style={{ fontSize: "0.75rem", color: "var(--text-faint)", fontFamily: "monospace" }}>
                      {p.stripeProductId}
                    </code>
                  </div>
                  {p.configured && (
                    <span style={{
                      display: "inline-flex", alignItems: "center", gap: 5,
                      padding: "3px 10px 3px 8px", borderRadius: 9999,
                      fontSize: "0.72rem", fontWeight: 600,
                      background: "var(--success-muted)", color: "var(--success)",
                    }}>
                      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--success)" }} />
                      Configured
                    </span>
                  )}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div>
                    <label className="gfd-label">PandaDoc Template ID</label>
                    <input
                      className="gfd-input"
                      placeholder="Template UUID from PandaDoc"
                      value={e.contractTemplateId ?? p.contractTemplateId}
                      onChange={(ev) => handleEdit(p.stripeProductId, "contractTemplateId", ev.target.value)}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div>
                      <label className="gfd-label">GHL Tag</label>
                      <input
                        className="gfd-input"
                        placeholder="e.g. new-client"
                        value={e.ghlTag ?? p.ghlTag}
                        onChange={(ev) => handleEdit(p.stripeProductId, "ghlTag", ev.target.value)}
                      />
                    </div>
                    <div>
                      <label className="gfd-label">Welcome Email Template</label>
                      <input
                        className="gfd-input"
                        placeholder="GHL template ID"
                        value={e.welcomeEmailTemplateId ?? p.welcomeEmailTemplateId}
                        onChange={(ev) => handleEdit(p.stripeProductId, "welcomeEmailTemplateId", ev.target.value)}
                      />
                    </div>
                  </div>

                  <div style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "12px 16px", background: "var(--bg-input)", borderRadius: "var(--radius)",
                    border: "1px solid var(--border)",
                  }}>
                    <div>
                      <div style={{ fontSize: "0.85rem", fontWeight: 500, color: "var(--text-secondary)" }}>Approval Mode</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-faint)", marginTop: 2 }}>
                        {approvalMode ? "Ask on Slack before onboarding" : "Onboard immediately on payment"}
                      </div>
                    </div>
                    <button
                      onClick={() => handleEdit(p.stripeProductId, "approvalMode", !approvalMode)}
                      style={{
                        position: "relative", width: 44, height: 24, borderRadius: 12, border: "none", padding: 2,
                        background: approvalMode ? "var(--accent)" : "rgba(255,255,255,0.1)",
                        transition: "background var(--transition)", flexShrink: 0, cursor: "pointer",
                      }}
                    >
                      <div style={{
                        width: 20, height: 20, borderRadius: "50%", background: "#fff",
                        transition: "transform var(--transition)",
                        transform: approvalMode ? "translateX(20px)" : "translateX(0)",
                        boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
                      }} />
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => handleSave(p)}
                  disabled={isSaving}
                  className={`gfd-btn ${justSaved ? "gfd-btn-ghost" : "gfd-btn-primary"}`}
                  style={{ width: "100%", marginTop: 18, padding: 11 }}
                >
                  {isSaving ? (
                    <>
                      <span style={{ width: 16, height: 16, border: "2px solid rgba(255,255,255,0.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.6s linear infinite", display: "inline-block" }} />
                      Saving...
                    </>
                  ) : justSaved ? (
                    <>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                      Saved
                    </>
                  ) : (
                    "Save configuration"
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
