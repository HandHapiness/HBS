import React, { useEffect, useState } from "react";
import Link from "next/link";
import Router, { useRouter } from "next/router";
import { sanitizeBranding } from "@/lib/branding";

const ADMIN_SESSION_CACHE_KEY = "hbs_admin_session_v1";
const SESSION_VERIFY_TTL_MS = 2 * 60 * 1000;

function parseJwtPayload(token) {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function getCachedAdminSession(token) {
  try {
    if (typeof window === "undefined" || !token) return null;
    const raw = sessionStorage.getItem(ADMIN_SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.token !== token || !parsed.user) return null;
    const payload = parseJwtPayload(token);
    if (payload?.exp && payload.exp * 1000 <= Date.now()) {
      sessionStorage.removeItem(ADMIN_SESSION_CACHE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export default function AdminLayout({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [branding, setBranding] = useState(() => sanitizeBranding(null));

  useEffect(() => {
    let active = true;
    fetch("/api/public/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.header) {
          setBranding(sanitizeBranding(data.header));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) {
      sessionStorage.removeItem(ADMIN_SESSION_CACHE_KEY);
      Router.replace("/admin/login");
      return;
    }

    const payload = parseJwtPayload(token);
    if (!payload || (payload.exp && payload.exp * 1000 <= Date.now())) {
      localStorage.removeItem("admin_token");
      sessionStorage.removeItem(ADMIN_SESSION_CACHE_KEY);
      Router.replace("/admin/login");
      return;
    }

    let cancelled = false;
    const cached = getCachedAdminSession(token);
    if (cached) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setUser(cached.user);
        setLoading(false);
      });
      if (Date.now() - (cached.verifiedAt || 0) < SESSION_VERIFY_TTL_MS) {
        return () => {
          cancelled = true;
        };
      }
    } else if (payload.username) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setUser({ username: payload.username, role: payload.role || "admin" });
        setLoading(false);
      });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    fetch("/api/admin/auth/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    })
      .then((res) => {
        if (res.status === 401 || res.status === 403) {
          throw new Error("Unauthorized");
        }
        if (!res.ok) {
          throw new Error("TemporaryError");
        }
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setUser(data.user);
        setLoading(false);
        try {
          sessionStorage.setItem(
            ADMIN_SESSION_CACHE_KEY,
            JSON.stringify({ token, user: data.user, verifiedAt: Date.now() })
          );
        } catch {}
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.message === "Unauthorized") {
          localStorage.removeItem("admin_token");
          sessionStorage.removeItem(ADMIN_SESSION_CACHE_KEY);
          Router.replace("/admin/login");
          return;
        }
        if (!cached && payload?.username) {
          setUser({ username: payload.username, role: payload.role || "admin" });
          setLoading(false);
        }
      })
      .finally(() => {
        clearTimeout(timeoutId);
      });

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("admin_token");
    sessionStorage.removeItem(ADMIN_SESSION_CACHE_KEY);
    router.push("/admin/login");
  };

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0a0a0a",
        color: "#fff",
        fontFamily: "Inter, sans-serif"
      }}>
        <div style={{ fontSize: "14px", opacity: 0.7 }}>Loading Admin Panel...</div>
      </div>
    );
  }

  const navItems = [
    { label: "Dashboard Overview", path: "/admin", icon: "📊" },
    { label: "Products Manager", path: "/admin/products", icon: "👜" },
    { label: "Bulk Upload CSV", path: "/admin/products?bulk=1", icon: "⇪" },
    { label: "Customers", path: "/admin/customers", icon: "👥" },
    { label: "Orders & Tracking", path: "/admin/orders", icon: "📦" },
    { label: "Support & WhatsApp", path: "/admin/support", icon: "💬" },
    { label: "Customer Reviews", path: "/admin/reviews", icon: "⭐" },
    { label: "CMS Website Editor", path: "/admin/content", icon: "⚙️" },
    { label: "3D Grid & Motion Studio", path: "/admin/studio", icon: "🎛️" },
    { label: "Integrations & SEO", path: "/admin/integrations", icon: "🔌" },
    { label: "View Storefront", path: "/", icon: "↗", external: true },
  ];

  return (
    <div className="admin-shell" style={{
      minHeight: "100vh",
      display: "flex",
      background: "#0a0a0a",
      color: "#f5f5f5",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      maxWidth: "100vw",
      overflowX: "auto",
    }}>
      {/* Mobile Top Bar */}
      <div className="admin-mobile-bar">
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <img
            src={branding.darkLogoUrl || branding.logoUrl}
            alt={branding.brandCompactName}
            onError={(e) => {
              if (e.currentTarget.getAttribute("src") !== "/logo.jpg") {
                e.currentTarget.src = "/logo.jpg";
              }
            }}
            style={{ width: "30px", height: "30px", borderRadius: "50%", objectFit: "cover" }}
          />
          <span style={{ fontSize: "12px", fontWeight: "700", letterSpacing: "0.08em", color: "#fff", textTransform: "uppercase" }}>
            {branding.brandCompactName}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.12)",
            color: "#fff",
            borderRadius: "8px",
            padding: "6px 12px",
            fontSize: "13px",
            fontWeight: "600",
            cursor: "pointer",
          }}
        >
          {mobileMenuOpen ? "Close ✕" : "Menu ☰"}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`admin-sidebar ${mobileMenuOpen ? "open" : ""}`}
        style={{
          width: "260px",
          background: "rgba(18, 18, 18, 0.96)",
          borderRight: "1px solid rgba(255,255,255,0.06)",
          backdropFilter: "blur(20px)",
          display: "flex",
          flexDirection: "column",
          flexShrink: 0,
        }}
      >
        {/* Sidebar Header */}
        <div style={{
          padding: "24px",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          display: "flex",
          alignItems: "center",
          gap: "12px"
        }}>
          <div style={{
            width: "38px",
            height: "38px",
            borderRadius: "50%",
            overflow: "hidden",
            flexShrink: 0,
            border: "1px solid rgba(255,255,255,0.12)",
            background: "#3b2314"
          }}>
            <img
              src={branding.darkLogoUrl || branding.logoUrl}
              alt={`${branding.brandCompactName} logo`}
              onError={(e) => {
                if (e.currentTarget.getAttribute("src") !== "/logo.jpg") {
                  e.currentTarget.src = "/logo.jpg";
                }
              }}
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", transform: "scale(1.14)" }}
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 }}>
            <span style={{ fontSize: "12px", fontWeight: "700", letterSpacing: "0.08em", color: "#fff", textTransform: "uppercase", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {branding.brandCompactName}
            </span>
            <span style={{ fontSize: "10px", color: "#a855f7", fontWeight: "600", textTransform: "uppercase" }}>
              Admin Dashboard
            </span>
          </div>
        </div>

        {/* User Info */}
        <div style={{ padding: "16px 24px", display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{
            width: "36px",
            height: "36px",
            background: "#a855f7",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: "bold",
            color: "#fff",
            fontSize: "14px"
          }}>
            {user?.username?.substring(0, 2).toUpperCase()}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "13px", fontWeight: "500", color: "#fff" }}>{user?.username}</span>
            <span style={{ fontSize: "11px", color: "#888", textTransform: "capitalize" }}>{user?.role}</span>
          </div>
        </div>

        {/* Nav links */}
        <nav style={{ flex: 1, padding: "20px 12px", display: "flex", flexDirection: "column", gap: "4px" }}>
          {navItems.map((item) => {
            const isActive =
              item.path === "/admin/products?bulk=1"
                ? router.pathname === "/admin/products" && router.query.bulk === "1"
                : item.path === "/admin/products"
                ? router.pathname === "/admin/products" && router.query.bulk !== "1"
                : router.pathname === item.path;
            return (
              <Link
                href={item.path}
                key={item.path}
                target={item.external ? "_blank" : undefined}
                rel={item.external ? "noreferrer" : undefined}
                style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "12px 16px",
                borderRadius: "10px",
                color: isActive ? "#fff" : "#aaa",
                background: isActive ? "rgba(255,255,255,0.06)" : "transparent",
                textDecoration: "none",
                fontSize: "13.5px",
                fontWeight: isActive ? "600" : "400",
                transition: "all 0.2s ease"
              }}
              onMouseEnter={(e) => {
                if (!isActive) e.currentTarget.style.color = "#fff";
              }}
              onMouseLeave={(e) => {
                if (!isActive) e.currentTarget.style.color = "#aaa";
              }}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div style={{ padding: "20px 12px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
          <button onClick={handleLogout} style={{
            width: "100%",
            background: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            color: "#f87171",
            padding: "10px",
            borderRadius: "10px",
            cursor: "pointer",
            fontSize: "13px",
            fontWeight: "500",
            transition: "all 0.2s ease"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "rgba(239, 68, 68, 0.18)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "rgba(239, 68, 68, 0.1)";
          }}
          >
            Logout Session
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="admin-main" style={{
        flex: 1,
        padding: "40px",
        overflowY: "auto",
        overflowX: "auto",
        WebkitOverflowScrolling: "touch",
        minWidth: 0,
        maxHeight: "100vh"
      }}>
        {children}
      </main>

      <style>{`
        .admin-mobile-bar {
          display: none;
        }
        @media (max-width: 900px) {
          .admin-shell {
            flex-direction: column !important;
          }
          .admin-mobile-bar {
            display: flex !important;
            align-items: center;
            justify-content: space-between;
            padding: 12px 16px;
            background: rgba(18, 18, 18, 0.96);
            border-bottom: 1px solid rgba(255,255,255,0.08);
            position: sticky;
            top: 0;
            z-index: 60;
          }
          .admin-sidebar {
            display: none !important;
            width: 100% !important;
            border-right: none !important;
            border-bottom: 1px solid rgba(255,255,255,0.08) !important;
          }
          .admin-sidebar.open {
            display: flex !important;
          }
          .admin-main {
            padding: 18px 14px 48px !important;
            max-height: none !important;
            width: 100% !important;
          }
        }
      `}</style>
    </div>
  );
}
