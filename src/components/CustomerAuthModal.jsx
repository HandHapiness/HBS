// src/components/CustomerAuthModal.jsx
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCustomer } from "@/context/CustomerContext";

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
          }).catch(() => { });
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
            zIndex: 1200,
            background: "rgba(0, 0, 0, 0.42)",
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
            className="hbs-auth-card"
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "440px",
              maxHeight: "calc(100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))",
              background: "rgba(255, 255, 255, 0.98)",
              borderRadius: "20px",
              boxShadow: "0 24px 64px rgba(0, 0, 0, 0.22)",
              border: "1px solid rgba(0,0,0,0.08)",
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
                  <span>50% OFF WHOLESALE</span>
                  <span style={{ opacity: 0.7 }}>·</span>
                  <span>7-DAY OFFER</span>
                </div>
                <h2 className="hbs-auth-title">
                  {authModalMode === "register"
                    ? "Create Account to Unlock Wholesale"
                    : "Welcome Back"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Close"
                className="hbs-auth-close"
              >
                ×
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="hbs-auth-body">
              <p className="hbs-auth-subtitle">
                {authModalMode === "register"
                  ? `Regular retail buyers have no minimum order (buy 1 unit at market price). Create a wholesale account to unlock 50% off with a $${offerStatus?.minOrder || 100} wholesale minimum.`
                  : "Sign in to access your 50% wholesale cart, order tracking, watchlist, and dedicated support agent."}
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
                      background: "#f7f4f0",
                      borderRadius: "12px",
                      marginBottom: "14px",
                    }}
                  >
                    {previewItem.image_url && (
                      <img
                        src={previewItem.image_url}
                        alt=""
                        style={{ width: "40px", height: "40px", borderRadius: "8px", objectFit: "cover", background: "#fff", flexShrink: 0 }}
                      />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: "12px", fontWeight: "600", color: "#111", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {previewItem.title}
                      </div>
                      <div style={{ fontSize: "11px", color: "#3b2314", fontWeight: "600" }}>
                        {list.length > 1
                          ? `${list.length} variations (${totalQty} units) added automatically after signup`
                          : totalQty > 1
                          ? `${totalQty} units added automatically after signup`
                          : "Added automatically to your cart after signup"}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Mode tabs */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px", background: "#f2f2f2", padding: "4px", borderRadius: "12px", marginBottom: "14px" }}>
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
                    background: authModalMode === "register" ? "#fff" : "transparent",
                    color: authModalMode === "register" ? "#111" : "#666",
                    boxShadow: authModalMode === "register" ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
                  }}
                >
                  Create Account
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
                    background: authModalMode === "login" ? "#fff" : "transparent",
                    color: authModalMode === "login" ? "#111" : "#666",
                    boxShadow: authModalMode === "login" ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
                  }}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleSubmit} className="hbs-auth-form">
                {authModalMode === "register" && (
                  <>
                    <input
                      type="text"
                      required
                      placeholder="Full Name *"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      style={fieldStyle}
                    />
                    <input
                      type="text"
                      placeholder="Store / Business Name (optional)"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      style={fieldStyle}
                    />
                    <input
                      type="tel"
                      placeholder="Phone Number (optional)"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      style={fieldStyle}
                    />
                    <textarea
                      required
                      rows={2}
                      placeholder="Shipping Address (Street, City, State/ZIP, Country) *"
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      style={{ ...fieldStyle, resize: "vertical", fontFamily: "inherit", minHeight: "62px" }}
                    />
                  </>
                )}
                <input
                  type="email"
                  required
                  placeholder="Email Address *"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={fieldStyle}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Password (min 6 chars) *"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={fieldStyle}
                />

                {error && (
                  <div style={{ fontSize: "12.5px", color: "#b91c1c", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "10px", padding: "9px 12px" }}>
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    marginTop: "2px",
                    background: "#111",
                    color: "#fff",
                    border: "none",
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
                    ? "Please wait..."
                    : authModalMode === "register"
                      ? "Unlock 50% Wholesale Offer"
                      : "Sign In"}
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

const fieldStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 13px",
  borderRadius: "11px",
  border: "1px solid rgba(0,0,0,0.14)",
  fontSize: "16px",
  outline: "none",
  background: "#fff",
  color: "#111",
};