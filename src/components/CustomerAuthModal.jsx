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
    setError("");
  }, [authModalMode, authModalOpen]);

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
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setAuthModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1200,
            background: "rgba(0, 0, 0, 0.35)",
            backdropFilter: "blur(18px)",
            WebkitBackdropFilter: "blur(18px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "440px",
              background: "rgba(255, 255, 255, 0.95)",
              borderRadius: "24px",
              padding: "28px",
              boxShadow: "0 24px 64px rgba(0, 0, 0, 0.18)",
              border: "1px solid rgba(0,0,0,0.06)",
              position: "relative",
              fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
            }}
          >
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Close"
              style={{
                position: "absolute",
                top: "16px",
                right: "16px",
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                border: "none",
                background: "rgba(0,0,0,0.06)",
                cursor: "pointer",
                fontSize: "18px",
                color: "#333",
              }}
            >
              ×
            </button>

            {/* Offer badge */}
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: "#3b2314",
                color: "#f6eee6",
                fontSize: "11px",
                fontWeight: "600",
                padding: "5px 11px",
                borderRadius: "999px",
                letterSpacing: "0.04em",
                marginBottom: "14px",
              }}
            >
              <span>50% OFF WHOLESALE</span>
              <span style={{ opacity: 0.7 }}>·</span>
              <span>7-DAY WELCOME OFFER</span>
            </div>

            <h2 style={{ fontSize: "22px", fontWeight: "700", color: "#111", margin: "0 0 6px" }}>
              {authModalMode === "register"
                ? "Create Account to Unlock Wholesale"
                : "Welcome Back"}
            </h2>
            <p style={{ fontSize: "13px", lineHeight: "1.5", color: "#555", margin: "0 0 18px" }}>
              {authModalMode === "register"
                ? "Get 50% off retail prices with a $100 minimum order for your first 7 days (after 7 days, the minimum becomes $1,000)."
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
                    marginBottom: "16px",
                  }}
                >
                  {previewItem.image_url && (
                    <img
                      src={previewItem.image_url}
                      alt=""
                      style={{ width: "40px", height: "40px", borderRadius: "8px", objectFit: "cover", background: "#fff" }}
                    />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "12px", fontWeight: "600", color: "#111", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {previewItem.title}
                    </div>
                    <div style={{ fontSize: "11px", color: "#3b2314", fontWeight: "600" }}>
                      {list.length > 1
                        ? `${list.length} variations (${totalQty} units) added to your wholesale cart after signup`
                        : totalQty > 1
                        ? `${totalQty} units added automatically to your wholesale cart after signup`
                        : "Added automatically to your wholesale cart after signup"}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Mode tabs */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px", background: "#f2f2f2", padding: "4px", borderRadius: "12px", marginBottom: "18px" }}>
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

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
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
                    style={{ ...fieldStyle, resize: "vertical", fontFamily: "inherit" }}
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
                  marginTop: "4px",
                  background: "#111",
                  color: "#fff",
                  border: "none",
                  borderRadius: "12px",
                  padding: "13px",
                  fontSize: "14px",
                  fontWeight: "600",
                  cursor: submitting ? "not-allowed" : "pointer",
                  opacity: submitting ? 0.7 : 1,
                }}
              >
                {submitting
                  ? "Please wait..."
                  : authModalMode === "register"
                    ? "Unlock 50% Wholesale Offer"
                    : "Sign In"}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const fieldStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 14px",
  borderRadius: "11px",
  border: "1px solid rgba(0,0,0,0.14)",
  fontSize: "13.5px",
  outline: "none",
  background: "#fff",
  color: "#111",
};