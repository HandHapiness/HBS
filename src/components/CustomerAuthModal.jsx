// src/components/CustomerAuthModal.jsx
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";

export default function CustomerAuthModal() {
  const {
    authModalOpen,
    setAuthModalOpen,
    authModalMode,
    setAuthModalMode,
    pendingProduct,
    setPendingProduct,
    setCartDrawerOpen,
    refreshCustomer,
    refreshOrders,
    setSession,
    offerStatus,
  } = useCustomer();

  const { t, formatUsd, isDark } = useStorefront();

  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => setError(""));
    return () => window.cancelAnimationFrame(rafId);
  }, [authModalMode, authModalOpen]);

  // Lock background page scroll while modal is open so mobile touch scrolling stays inside modal
  useEffect(() => {
    if (!authModalOpen || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [authModalOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (authModalMode === "register" && !shippingAddress.trim()) {
      setError("Shipping address is required.");
      return;
    }
    setSubmitting(true);

    try {
      const endpoint =
        authModalMode === "register"
          ? "/api/customer/auth/register"
          : "/api/customer/auth/login";
      const body =
        authModalMode === "register"
          ? {
              name,
              businessName,
              phone: phone.trim(),
              shippingAddress: shippingAddress.trim(),
              email,
              password,
            }
          : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Authentication failed");

      if (typeof setSession === "function") {
        await setSession(data.token, data.customer);
      } else {
        if (data.token && typeof window !== "undefined") {
          localStorage.setItem("hbs_customer_token", data.token);
        }
        if (pendingProduct && data.token) {
          const isBatch = Array.isArray(pendingProduct);
          await fetch("/api/customer/cart", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${data.token}`,
            },
            body: JSON.stringify(
              isBatch
                ? { action: "add_many", items: pendingProduct }
                : { action: "add", product: pendingProduct, qty: pendingProduct.qty || 1 }
            ),
          }).catch(() => {});
          if (typeof setPendingProduct === "function") setPendingProduct(null);
        }
        if (typeof refreshCustomer === "function") await refreshCustomer();
        if (typeof refreshOrders === "function") await refreshOrders();
        setAuthModalOpen(false);
        if (pendingProduct && typeof setCartDrawerOpen === "function") {
          setCartDrawerOpen(true);
        }
      }

      setName("");
      setBusinessName("");
      setPhone("");
      setShippingAddress("");
      setEmail("");
      setPassword("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fieldStyle = {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 13px",
    borderRadius: "11px",
    border: isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.14)",
    fontSize: "16px",
    outline: "none",
    background: isDark ? "#1d1d24" : "#fff",
    color: isDark ? "#f5f5f4" : "#111",
  };

  const minWelcomeFormatted = formatUsd(offerStatus?.minOrder || 100);
  const stdMinFormatted = formatUsd(offerStatus?.standardMin || 1000);

  return (
    <AnimatePresence>
      {authModalOpen && (
        <motion.div
          className="hbs-auth-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setAuthModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2450,
            background: isDark ? "rgba(0, 0, 0, 0.72)" : "rgba(0, 0, 0, 0.42)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "max(12px, env(safe-area-inset-top, 0px)) 12px max(12px, env(safe-area-inset-bottom, 0px))",
            overflow: "hidden",
            boxSizing: "border-box",
          }}
        >
          <motion.div
            className={`hbs-auth-card ${isDark ? "dark" : ""}`}
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "440px",
              maxHeight: "calc(100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))",
              background: isDark ? "rgba(20, 20, 24, 0.98)" : "rgba(255, 255, 255, 0.98)",
              borderRadius: "20px",
              boxShadow: "0 24px 64px rgba(0, 0, 0, 0.35)",
              border: isDark ? "1px solid rgba(255,255,255,0.12)" : "1px solid rgba(0,0,0,0.08)",
              position: "relative",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
            }}
          >
            {/* Sticky Header with always-visible close button */}
            <div className="hbs-auth-header">
              <div style={{ minWidth: 0, flex: 1, paddingRight: "10px" }}>
                <div className="hbs-auth-badge">
                  <span>{t("auth.welcomeBadge")}</span>
                </div>
                <h2 className="hbs-auth-title">
                  {authModalMode === "register"
                    ? t("auth.createTitle")
                    : t("auth.signInTitle")}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label={t("prod.close")}
                className="hbs-auth-close"
              >
                ×
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="hbs-auth-body">
              <p className="hbs-auth-subtitle">
                {authModalMode === "register"
                  ? t("auth.createSubtitle", { min: minWelcomeFormatted, std: stdMinFormatted })
                  : t("auth.signInSubtitle")}
              </p>

              {pendingProduct && (() => {
                const list = Array.isArray(pendingProduct) ? pendingProduct : [pendingProduct];
                const previewItem = list[0];
                const totalQty = list.reduce((sum, it) => sum + (parseInt(it?.qty, 10) || 1), 0);
                if (!previewItem) return null;
                return (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      padding: "10px",
                      background: isDark ? "#1e1a18" : "#f7f4f0",
                      border: isDark ? "1px solid rgba(214, 184, 156, 0.2)" : "none",
                      borderRadius: "12px",
                      marginBottom: "14px",
                    }}
                  >
                    {previewItem.image_url && (
                      <img
                        src={previewItem.image_url}
                        alt=""
                        style={{ width: "40px", height: "40px", borderRadius: "8px", objectFit: "cover", background: isDark ? "#23232c" : "#fff", flexShrink: 0 }}
                      />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: "12px", fontWeight: "600", color: isDark ? "#f5f5f4" : "#111", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {previewItem.title}
                      </div>
                      <div style={{ fontSize: "11px", color: isDark ? "#d6b89c" : "#3b2314", fontWeight: "600" }}>
                        {totalQty > 1 ? `${totalQty} × · ` : ""}{t("auth.autoAdded")}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Mode tabs */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "6px",
                  background: isDark ? "#1d1d24" : "#f2f2f2",
                  padding: "4px",
                  borderRadius: "12px",
                  marginBottom: "14px",
                }}
              >
                <button
                  type="button"
                  onClick={() => setAuthModalMode("register")}
                  style={{
                    border: "none",
                    borderRadius: "9px",
                    padding: "8px",
                    fontSize: "12.5px",
                    fontWeight: "600",
                    cursor: "pointer",
                    background: authModalMode === "register" ? (isDark ? "#2a2a34" : "#fff") : "transparent",
                    color: authModalMode === "register" ? (isDark ? "#f5f5f4" : "#111") : (isDark ? "#a1a1aa" : "#666"),
                    boxShadow: authModalMode === "register" ? "0 1px 4px rgba(0,0,0,0.16)" : "none",
                  }}
                >
                  {t("auth.tabCreate")}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModalMode("login")}
                  style={{
                    border: "none",
                    borderRadius: "9px",
                    padding: "8px",
                    fontSize: "12.5px",
                    fontWeight: "600",
                    cursor: "pointer",
                    background: authModalMode === "login" ? (isDark ? "#2a2a34" : "#fff") : "transparent",
                    color: authModalMode === "login" ? (isDark ? "#f5f5f4" : "#111") : (isDark ? "#a1a1aa" : "#666"),
                    boxShadow: authModalMode === "login" ? "0 1px 4px rgba(0,0,0,0.16)" : "none",
                  }}
                >
                  {t("auth.tabSignIn")}
                </button>
              </div>

              <form onSubmit={handleSubmit} className="hbs-auth-form">
                {authModalMode === "register" && (
                  <>
                    <input
                      type="text"
                      required
                      placeholder={t("auth.fullName")}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      style={fieldStyle}
                    />
                    <input
                      type="text"
                      placeholder={t("auth.storeName")}
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      style={fieldStyle}
                    />
                    <input
                      type="tel"
                      placeholder={t("auth.phone")}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      style={fieldStyle}
                    />
                    <textarea
                      required
                      rows={2}
                      placeholder={t("auth.shippingAddress")}
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      style={{ ...fieldStyle, resize: "vertical", fontFamily: "inherit", minHeight: "62px" }}
                    />
                  </>
                )}
                <input
                  type="email"
                  required
                  placeholder={t("auth.email")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={fieldStyle}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder={t("auth.password")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={fieldStyle}
                />

                {error && (
                  <div style={{ fontSize: "12.5px", color: isDark ? "#fca5a5" : "#b91c1c", background: isDark ? "rgba(185,28,28,0.2)" : "#fef2f2", border: "1px solid rgba(248,113,113,0.4)", borderRadius: "10px", padding: "9px 12px" }}>
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    marginTop: "2px",
                    background: isDark ? "#3b2314" : "#111",
                    color: isDark ? "#f8f3ed" : "#fff",
                    border: isDark ? "1px solid rgba(214, 184, 156, 0.3)" : "none",
                    borderRadius: "12px",
                    padding: "13px",
                    fontSize: "14px",
                    fontWeight: "600",
                    cursor: submitting ? "not-allowed" : "pointer",
                    opacity: submitting ? 0.7 : 1,
                    flexShrink: 0,
                  }}
                >
                  {submitting
                    ? t("auth.submitting")
                    : authModalMode === "register"
                      ? t("auth.submitCreate")
                      : t("auth.submitSignIn")}
                </button>
              </form>
            </div>
          </motion.div>

          <style>{`
            .hbs-auth-header {
              display: flex;
              align-items: flex-start;
              justify-content: space-between;
              padding: 18px 20px 12px;
              border-bottom: 1px solid rgba(0, 0, 0, 0.07);
              background: #fff;
              flex-shrink: 0;
            }
            .hbs-auth-card.dark .hbs-auth-header {
              background: #18181e;
              border-bottom-color: rgba(255, 255, 255, 0.09);
            }
            .hbs-auth-badge {
              display: inline-flex;
              align-items: center;
              gap: 6px;
              background: #3b2314;
              color: #f6eee6;
              font-size: 10px;
              font-weight: 700;
              padding: 4px 10px;
              border-radius: 999px;
              letter-spacing: 0.04em;
              margin-bottom: 8px;
            }
            .hbs-auth-title {
              font-size: 19px;
              font-weight: 700;
              line-height: 1.2;
              color: #111;
              margin: 0;
            }
            .hbs-auth-card.dark .hbs-auth-title {
              color: #f5f5f4;
            }
            .hbs-auth-close {
              width: 34px;
              height: 34px;
              flex-shrink: 0;
              border-radius: 50%;
              border: 1px solid rgba(0, 0, 0, 0.08);
              background: #f3f3f3;
              cursor: pointer;
              font-size: 20px;
              line-height: 1;
              color: #111;
              display: flex;
              align-items: center;
              justify-content: center;
              padding: 0;
            }
            .hbs-auth-card.dark .hbs-auth-close {
              background: #24242d;
              border-color: rgba(255, 255, 255, 0.14);
              color: #f5f5f4;
            }
            .hbs-auth-close:active {
              background: #e5e5e5;
            }
            .hbs-auth-body {
              flex: 1 1 auto;
              min-height: 0;
              overflow-y: auto;
              -webkit-overflow-scrolling: touch;
              overscroll-behavior: contain;
              padding: 14px 20px 22px;
              touch-action: pan-y;
            }
            .hbs-auth-subtitle {
              font-size: 12.5px;
              line-height: 1.45;
              color: #555;
              margin: 0 0 14px;
            }
            .hbs-auth-card.dark .hbs-auth-subtitle {
              color: #a1a1aa;
            }
            .hbs-auth-form {
              display: flex;
              flex-direction: column;
              gap: 10px;
            }
            @media (max-width: 640px) {
              .hbs-auth-card {
                border-radius: 18px !important;
              }
              .hbs-auth-header {
                padding: 14px 16px 10px;
              }
              .hbs-auth-title {
                font-size: 17px;
              }
              .hbs-auth-body {
                padding: 12px 16px 18px;
              }
              .hbs-auth-subtitle {
                font-size: 12px;
                margin-bottom: 12px;
              }
              .hbs-auth-form {
                gap: 8px;
              }
            }
          `}</style>
        </motion.div>
      )}
    </AnimatePresence>
  );
}