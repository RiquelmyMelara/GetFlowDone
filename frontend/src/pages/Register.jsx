import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const data = await api.register(email, password);
      localStorage.setItem("gfd_token", data.token);
      localStorage.setItem("gfd_user", JSON.stringify(data.user));
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-bg-grid" />
      <div className="auth-bg-glow" />

      <form onSubmit={handleSubmit} className="auth-form animate-in">
        <div className="auth-logo">
          <svg width="40" height="40" viewBox="0 0 28 28" fill="none">
            <rect width="28" height="28" rx="8" fill="url(#lgReg)" />
            <path d="M8 14.5L12 18.5L20 10.5" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            <defs>
              <linearGradient id="lgReg" x1="0" y1="0" x2="28" y2="28">
                <stop stopColor="#6366f1"/>
                <stop offset="1" stopColor="#7c3aed"/>
              </linearGradient>
            </defs>
          </svg>
        </div>

        <h1 className="auth-title">Create your account</h1>
        <p className="auth-subtitle">Start automating client onboarding today</p>

        {error && <div className="auth-error">{error}</div>}

        <div className="auth-field">
          <label className="gfd-label">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="gfd-input"
            placeholder="you@agency.com"
          />
        </div>

        <div className="auth-field">
          <label className="gfd-label">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            className="gfd-input"
            placeholder="Minimum 8 characters"
          />
        </div>

        <div className="auth-field">
          <label className="gfd-label">Confirm password</label>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            className="gfd-input"
            placeholder="Re-enter your password"
          />
        </div>

        <button type="submit" disabled={loading} className="gfd-btn gfd-btn-primary auth-submit">
          {loading ? <span className="auth-spinner" /> : null}
          {loading ? "Creating account..." : "Create account"}
        </button>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>

      <style>{`
        .auth-wrapper {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
          position: relative;
          overflow: hidden;
        }
        .auth-bg-grid {
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px);
          background-size: 60px 60px;
        }
        .auth-bg-glow {
          position: absolute;
          top: -40%;
          left: 50%;
          transform: translateX(-50%);
          width: 600px;
          height: 600px;
          background: radial-gradient(circle, rgba(99,102,241,0.12) 0%, transparent 60%);
          pointer-events: none;
        }
        .auth-form {
          width: 100%;
          max-width: 400px;
          background: var(--bg-card);
          backdrop-filter: blur(16px);
          border: 1px solid var(--border);
          border-radius: var(--radius-xl);
          padding: 40px 32px;
          position: relative;
          z-index: 1;
          box-shadow: var(--shadow-lg);
        }
        .auth-logo { display: flex; justify-content: center; margin-bottom: 24px; }
        .auth-title {
          text-align: center; font-size: 1.4rem; font-weight: 700;
          letter-spacing: -0.02em; color: var(--text); margin-bottom: 4px;
        }
        .auth-subtitle {
          text-align: center; color: var(--text-muted);
          font-size: 0.875rem; margin-bottom: 28px;
        }
        .auth-field { margin-bottom: 18px; }
        .auth-submit { width: 100%; margin-top: 8px; padding: 12px; font-size: 0.925rem; }
        .auth-error {
          background: var(--danger-muted); color: var(--danger);
          padding: 10px 14px; border-radius: var(--radius);
          font-size: 0.85rem; margin-bottom: 18px;
          border: 1px solid rgba(239, 68, 68, 0.15);
        }
        .auth-footer { text-align: center; margin-top: 20px; font-size: 0.85rem; color: var(--text-muted); }
        .auth-spinner {
          width: 16px; height: 16px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top-color: #fff; border-radius: 50%;
          animation: spin 0.6s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
