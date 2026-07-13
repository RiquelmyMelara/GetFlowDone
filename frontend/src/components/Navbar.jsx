import React from "react";
import { NavLink, useNavigate } from "react-router-dom";

const links = [
  { to: "/dashboard", label: "Dashboard", icon: <IconDashboard /> },
  { to: "/integrations", label: "Integrations", icon: <IconPlug /> },
  { to: "/products", label: "Products", icon: <IconPackage /> },
  { to: "/chat", label: "Agent Chat", icon: <IconChat /> },
];

export default function Navbar() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("gfd_token");
    localStorage.removeItem("gfd_user");
    navigate("/login");
  };

  const user = (() => {
    try { return JSON.parse(localStorage.getItem("gfd_user") || "{}"); } catch { return {}; }
  })();

  return (
    <nav className="gfd-sidebar">
      <div className="gfd-sidebar-top">
        <div className="gfd-sidebar-brand">
          <div className="gfd-sidebar-logo">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <rect width="28" height="28" rx="8" fill="url(#lg)" />
              <path d="M8 14.5L12 18.5L20 10.5" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              <defs>
                <linearGradient id="lg" x1="0" y1="0" x2="28" y2="28">
                  <stop stopColor="#6366f1"/>
                  <stop offset="1" stopColor="#7c3aed"/>
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div>
            <div className="gfd-sidebar-title">GetFlowDone</div>
            <div className="gfd-sidebar-plan">{user.plan || "alpha"} plan</div>
          </div>
        </div>

        <div className="gfd-sidebar-section-label">Menu</div>

        <div className="gfd-sidebar-links">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `gfd-sidebar-link ${isActive ? "gfd-sidebar-link-active" : ""}`
              }
            >
              <span className="gfd-sidebar-link-icon">{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
        </div>
      </div>

      <div className="gfd-sidebar-bottom">
        <div className="gfd-sidebar-user">
          <div className="gfd-sidebar-avatar">
            {(user.email || "U")[0].toUpperCase()}
          </div>
          <div className="gfd-sidebar-user-info">
            <div className="gfd-sidebar-user-email">{user.email || "User"}</div>
          </div>
        </div>
        <button onClick={handleLogout} className="gfd-btn gfd-btn-ghost gfd-sidebar-logout">
          <IconLogout />
          Log out
        </button>
      </div>

      <style>{`
        .gfd-sidebar {
          width: 260px;
          min-width: 260px;
          background: var(--bg-surface);
          border-right: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          padding: 20px 12px;
          position: relative;
          overflow: hidden;
        }
        .gfd-sidebar::after {
          content: '';
          position: absolute;
          top: 0;
          right: 0;
          width: 1px;
          height: 100%;
          background: linear-gradient(
            180deg,
            transparent,
            rgba(99, 102, 241, 0.15) 30%,
            rgba(99, 102, 241, 0.15) 70%,
            transparent
          );
        }
        .gfd-sidebar-top { flex: 1; }
        .gfd-sidebar-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 4px 12px 20px;
        }
        .gfd-sidebar-logo {
          flex-shrink: 0;
        }
        .gfd-sidebar-title {
          font-size: 1.05rem;
          font-weight: 700;
          color: var(--text);
          letter-spacing: -0.02em;
        }
        .gfd-sidebar-plan {
          font-size: 0.7rem;
          font-weight: 500;
          color: var(--accent-light);
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }
        .gfd-sidebar-section-label {
          font-size: 0.68rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: var(--text-faint);
          padding: 0 14px;
          margin-bottom: 8px;
        }
        .gfd-sidebar-links {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .gfd-sidebar-link {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 9px 14px;
          border-radius: var(--radius);
          font-size: 0.875rem;
          font-weight: 500;
          color: var(--text-secondary);
          text-decoration: none;
          transition: all var(--transition);
          position: relative;
        }
        .gfd-sidebar-link:hover {
          background: var(--bg-hover);
          color: var(--text);
        }
        .gfd-sidebar-link-active {
          background: var(--accent-muted);
          color: var(--accent-light) !important;
        }
        .gfd-sidebar-link-active::before {
          content: '';
          position: absolute;
          left: 0;
          top: 50%;
          transform: translateY(-50%);
          width: 3px;
          height: 20px;
          border-radius: 0 3px 3px 0;
          background: var(--accent);
        }
        .gfd-sidebar-link-icon {
          display: flex;
          align-items: center;
          color: inherit;
          opacity: 0.7;
        }
        .gfd-sidebar-link-active .gfd-sidebar-link-icon { opacity: 1; }
        .gfd-sidebar-bottom {
          border-top: 1px solid var(--border);
          padding-top: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .gfd-sidebar-user {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 0 6px;
        }
        .gfd-sidebar-avatar {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: linear-gradient(135deg, var(--accent), #7c3aed);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.8rem;
          font-weight: 700;
          color: #fff;
          flex-shrink: 0;
        }
        .gfd-sidebar-user-email {
          font-size: 0.8rem;
          color: var(--text-secondary);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          max-width: 160px;
        }
        .gfd-sidebar-logout {
          width: 100%;
          font-size: 0.8rem;
          padding: 8px 14px;
          justify-content: flex-start;
        }
      `}</style>
    </nav>
  );
}

function IconDashboard() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconPlug() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
}

function IconPackage() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m16.5 9.4-9-5.19M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  );
}

function IconChat() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function IconLogout() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}
