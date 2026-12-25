import Head from "next/head";
import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { sanitizeBranding } from "@/lib/branding";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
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
    // Only redirect straight to admin panel if token exists and is not expired
    const token = localStorage.getItem("admin_token");
    if (!token) return;
    try {
      const parts = token.split(".");
      if (parts.length === 3) {
        const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
        const payload = JSON.parse(atob(padded));
        if (!payload?.exp || payload.exp * 1000 > Date.now()) {
          router.replace("/admin");
          return;
        }
      }
      localStorage.removeItem("admin_token");
      sessionStorage.removeItem("hbs_admin_session_v1");
    } catch {
      localStorage.removeItem("admin_token");
    }
  }, [router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Authentication failed");
      }

      localStorage.setItem("admin_token", data.token);
      router.push("/admin");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>Admin Login - handmadebestseller</title>
      </Head>
      <div style={{
        minHeight: "100vh",
        background: "#080808",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      }}>
        <div style={{
          maxWidth: "400px",
          width: "100%",
          background: "rgba(20, 20, 20, 0.6)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          borderRadius: "24px",
          border: "1px solid rgba(255, 255, 255, 0.05)",
          boxShadow: "0 24px 80px rgba(0, 0, 0, 0.5)",
          padding: "40px"
        }}>
          {/* Logo Title */}
          <div style={{ textAlign: "center", marginBottom: "32px", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
            <div style={{
              width: "72px",
              height: "72px",
              borderRadius: "50%",
              overflow: "hidden",
              border: "2px solid rgba(255,255,255,0.12)",
              boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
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
            <div>
              <span style={{
                fontSize: "14px",
                fontWeight: "700",
                letterSpacing: "0.12em",
                color: "#fff",
                display: "block",
                marginBottom: "4px",
                textTransform: "uppercase"
              }}>
                {branding.brandCompactName}
              </span>
              <span style={{ fontSize: "11px", color: "#a855f7", fontWeight: "600", textTransform: "uppercase" }}>
                Admin Portal
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {error && (
              <div style={{
                background: "rgba(239, 68, 68, 0.1)",
                border: "1px solid rgba(239, 68, 68, 0.2)",
                color: "#f87171",
                padding: "12px 16px",
                borderRadius: "12px",
                fontSize: "13px",
                textAlign: "center"
              }}>
                {error}
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <label style={{ fontSize: "12px", color: "#aaa", fontWeight: "500" }}>Email</label>
              <input
                type="email"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter admin email"
                autoComplete="email"
                required
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "12px",
                  padding: "12px 16px",
                  color: "#fff",
                  fontSize: "14px",
                  outline: "none",
                  transition: "border 0.2s ease",
                }}
                onFocus={(e) => e.currentTarget.style.borderColor = "#a855f7"}
                onBlur={(e) => e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <label style={{ fontSize: "12px", color: "#aaa", fontWeight: "500" }}>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "12px",
                  padding: "12px 16px",
                  color: "#fff",
                  fontSize: "14px",
                  outline: "none",
                  transition: "border 0.2s ease",
                }}
                onFocus={(e) => e.currentTarget.style.borderColor = "#a855f7"}
                onBlur={(e) => e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                background: "#a855f7",
                color: "#fff",
                border: "none",
                borderRadius: "12px",
                padding: "14px",
                fontSize: "14px",
                fontWeight: "600",
                cursor: "pointer",
                transition: "opacity 0.2s ease, transform 0.1s ease",
                marginTop: "10px"
              }}
              onMouseEnter={(e) => e.currentTarget.style.opacity = 0.9}
              onMouseLeave={(e) => e.currentTarget.style.opacity = 1}
            >
              {loading ? "Authenticating..." : "Login to Dashboard"}
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
