// src/components/BuyNowCheckoutModal.jsx
// Instant customer info & payment gateway picker shown right before redirecting to Stripe or PayPal.
import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCustomer } from "@/context/CustomerContext";

const BUYER_CACHE_KEY = "hbs_buyer_info_v1";

// Module-level cache so opening the checkout modal has zero latency across clicks
let cachedPublicSettings = null;
let cachedSettingsAt = 0;

async function fetchPublicSettingsFast() {
  if (cachedPublicSettings && Date.now() - cachedSettingsAt < 60000) {
    return cachedPublicSettings;
  }
  const res = await fetch("/api/public/settings");
  if (!res.ok) return null;
  const data = await res.json();
  cachedPublicSettings = data;
  cachedSettingsAt = Date.now();
  return data;
}

export function prefetchCheckoutSettings() {
  if (typeof window === "undefined") return;
  fetchPublicSettingsFast().catch(() => {});
}

export default function BuyNowCheckoutModal({
  open,
  items = [],
  onClose,
  fallbackStripeEnabled = true,
}) {
  const { customer } = useCustomer();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [note, setNote] = useState("");
  const [gateway, setGateway] = useState("stripe");
  const [gateways, setGateways] = useState({
    stripe: Boolean(fallbackStripeEnabled),
    paypal: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    Promise.resolve().then(() => {
      if (cancelled) return;
      setError("");
      setSubmitting(false);

      // Pre-fill from logged-in customer or last local non-sensitive shipping contact
      let cached = {};
      try {
        const raw = localStorage.getItem(BUYER_CACHE_KEY);
        if (raw) cached = JSON.parse(raw) || {};
      } catch {}

      const nameParts = String(customer?.name || "").trim().split(/\s+/);
      const custFirst = nameParts[0] || "";
      const custLast = nameParts.slice(1).join(" ") || "";

      setFirstName((prev) => prev || custFirst || cached.firstName || "");
      setLastName((prev) => prev || custLast || cached.lastName || "");
      setEmail((prev) => prev || customer?.email || cached.email || "");
      setPhone((prev) => prev || customer?.phone || cached.phone || "");
      setShippingAddress((prev) => prev || customer?.shippingAddress || cached.shippingAddress || "");
    });

    fetchPublicSettingsFast()
      .then((data) => {
        if (cancelled || !data?.payments) return;
        const stripeOk = Boolean(data.payments.stripe?.enabled || fallbackStripeEnabled);
        const paypalOk = Boolean(data.payments.paypal?.enabled);
        setGateways({ stripe: stripeOk, paypal: paypalOk });
        if (customer?.defaultPaymentGateway === "paypal" && paypalOk) {
          setGateway("paypal");
        } else if (!stripeOk && paypalOk) {
          setGateway("paypal");
        } else {
          setGateway("stripe");
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [open, customer, fallbackStripeEnabled]);

  const totalAmount = items.reduce((sum, it) => {
    const p = parseFloat(String(it.price || "").replace(/[^0-9.,-]/g, "").replace(",", "."));
    const q = Math.max(1, parseInt(it.qty, 10) || 1);
    return sum + (Number.isFinite(p) ? p * q : 0);
  }, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const fn = firstName.trim();
    const ln = lastName.trim();
    const em = email.trim().toLowerCase();
    const ph = phone.trim();
    const addr = shippingAddress.trim();

    if (!fn || !ln) {
      setError("Please enter your first name and last name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!ph || ph.replace(/\D/g, "").length < 6) {
      setError("Please enter a valid phone number.");
      return;
    }
    if (!addr || addr.length < 6) {
      setError("Please enter your full shipping address.");
      return;
    }
    if (!items || items.length === 0) {
      setError("No product selected.");
      return;
    }

    try {
      localStorage.setItem(
        BUYER_CACHE_KEY,
        JSON.stringify({ firstName: fn, lastName: ln, email: em, phone: ph, shippingAddress: addr })
      );
    } catch {}

    setSubmitting(true);
    try {
      const endpoint = gateway === "paypal" ? "/api/checkout/paypal-create" : "/api/checkout";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: {
            customerId: customer?.id || "",
            firstName: fn,
            lastName: ln,
            email: em,
            phone: ph,
            shippingAddress: addr,
            note: note.trim(),
          },
          items: items.map((it) => ({
            title: it.title,
            sku: it.sku || "",
            price: it.price,
            image: it.image_url || it.image || "",
            qty: it.qty || 1,
            selectedSize: it.selectedSize || "",
            selectedColor: it.selectedColor || "",
            note: it.note || "",
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || "Could not start payment checkout.");
      }
      window.location.href = data.url;
    } catch (err) {
      setError(err.message || "Payment error. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="buynow-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2600,
            background: "rgba(10, 10, 12, 0.72)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
          }}
        >
          <motion.div
            key="buynow-card"
            role="dialog"
            aria-modal="true"
            aria-label="Checkout Details"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(480px, 96vw)",
              maxHeight: "92vh",
              overflowY: "auto",
              background: "#fff",
              color: "#111",
              borderRadius: "20px",
              padding: "22px",
              boxShadow: "0 24px 64px rgba(0,0,0,0.35)",
              border: "1px solid rgba(0,0,0,0.08)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "14px" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "18px", fontWeight: "700", color: "#111" }}>
                  Shipping &amp; Contact Details
                </h2>
                <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "#666" }}>
                  Enter your details before proceeding to secure payment.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close checkout"
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  border: "1px solid #e5e5e5",
                  background: "#f7f7f7",
                  color: "#111",
                  fontSize: "18px",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                ×
              </button>
            </div>

            {/* Order Summary Strip */}
            <div
              style={{
                background: "#faf8f5",
                border: "1px solid #eadfd2",
                borderRadius: "12px",
                padding: "10px 12px",
                marginBottom: "14px",
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              {items.slice(0, 4).map((it, idx) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "12px", color: "#222" }}>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <strong>×{it.qty || 1}</strong> {it.title}
                    {[it.selectedSize, it.selectedColor].filter(Boolean).length > 0 && (
                      <span style={{ color: "#666" }}>
                        {" "}({[it.selectedSize, it.selectedColor].filter(Boolean).join(" / ")})
                      </span>
                    )}
                  </span>
                  <span style={{ fontWeight: "600", flexShrink: 0 }}>{it.price}</span>
                </div>
              ))}
              {items.length > 4 && (
                <div style={{ fontSize: "11px", color: "#777" }}>+{items.length - 4} more item(s)</div>
              )}
              {totalAmount > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #e7dfd4", marginTop: "6px", paddingTop: "6px", fontSize: "13px", fontWeight: "700", color: "#3b2314" }}>
                  <span>Estimated Total</span>
                  <span>${totalAmount.toFixed(2)}</span>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={labelStyle}>First Name *</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Ahmed"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Last Name *</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Benali"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={labelStyle}>Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@email.com"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 555 123 4567"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label style={labelStyle}>Shipping Address *</label>
                <textarea
                  required
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Street, apartment, city, postal code, country"
                  style={{ ...inputStyle, resize: "vertical", minHeight: "58px" }}
                />
              </div>

              <div>
                <label style={labelStyle}>Delivery Note (optional)</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Color preference, gift note, or delivery instruction"
                  style={inputStyle}
                />
              </div>

              {/* Payment Gateway Picker */}
              <div>
                <label style={labelStyle}>Payment Method</label>
                <div style={{ display: "grid", gridTemplateColumns: gateways.paypal && gateways.stripe ? "1fr 1fr" : "1fr", gap: "8px" }}>
                  {gateways.stripe && (
                    <button
                      type="button"
                      onClick={() => setGateway("stripe")}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "10px",
                        border: gateway === "stripe" ? "2px solid #111" : "1px solid #d4d4d8",
                        background: gateway === "stripe" ? "#111" : "#fff",
                        color: gateway === "stripe" ? "#fff" : "#111",
                        fontSize: "12.5px",
                        fontWeight: "700",
                        cursor: "pointer",
                      }}
                    >
                      Credit / Debit Card (Stripe)
                    </button>
                  )}
                  {gateways.paypal && (
                    <button
                      type="button"
                      onClick={() => setGateway("paypal")}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "10px",
                        border: gateway === "paypal" ? "2px solid #0070ba" : "1px solid #d4d4d8",
                        background: gateway === "paypal" ? "#0070ba" : "#fff",
                        color: gateway === "paypal" ? "#fff" : "#003087",
                        fontSize: "12.5px",
                        fontWeight: "700",
                        cursor: "pointer",
                      }}
                    >
                      PayPal
                    </button>
                  )}
                </div>
              </div>

              {error && (
                <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: "12.5px", fontWeight: "600" }}>
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || (!gateways.stripe && !gateways.paypal)}
                style={{
                  marginTop: "4px",
                  width: "100%",
                  padding: "13px 16px",
                  borderRadius: "12px",
                  border: "none",
                  background: gateway === "paypal" ? "#0070ba" : "#111",
                  color: "#fff",
                  fontSize: "14px",
                  fontWeight: "700",
                  cursor: submitting ? "not-allowed" : "pointer",
                  opacity: submitting ? 0.72 : 1,
                }}
              >
                {submitting
                  ? `Opening ${gateway === "paypal" ? "PayPal" : "Stripe"}...`
                  : `Continue to ${gateway === "paypal" ? "PayPal" : "Stripe Payment"}`}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const labelStyle = {
  display: "block",
  fontSize: "11.5px",
  fontWeight: "700",
  color: "#333",
  marginBottom: "4px",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "9px 11px",
  borderRadius: "10px",
  border: "1px solid #d4d4d8",
  background: "#fafafa",
  color: "#111",
  fontSize: "13px",
  outline: "none",
};
