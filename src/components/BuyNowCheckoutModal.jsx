// src/components/BuyNowCheckoutModal.jsx
// Instant customer info & payment gateway picker shown right before redirecting to Stripe or PayPal.
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";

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
  const { t, formatUsd, currency, isDark } = useStorefront();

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
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    Promise.resolve().then(() => {
      if (cancelled) return;
      setError("");
      setSubmitting(false);
      setAcceptedPolicies(false);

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

  const totalQty = items.reduce((sum, it) => sum + Math.max(1, parseInt(it.qty, 10) || 1), 0);

  const totalAmountUsd = items.reduce((sum, it) => {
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
    if (!acceptedPolicies) {
      setError("Please check the box confirming you have read and accept the Shipping Policy and Return Policy.");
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
          currency,
          acceptedPolicies: true,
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

  const labelStyle = {
    display: "block",
    fontSize: "11.5px",
    fontWeight: "700",
    color: isDark ? "#d4d4d8" : "#333",
    marginBottom: "4px",
  };

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box",
    padding: "9px 11px",
    borderRadius: "10px",
    border: isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid #d4d4d8",
    background: isDark ? "#1d1d24" : "#fafafa",
    color: isDark ? "#f5f5f4" : "#111",
    fontSize: "13px",
    outline: "none",
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="buynow-backdrop"
          data-hbs-modal-blocking="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2600,
            background: isDark ? "rgba(0, 0, 0, 0.8)" : "rgba(10, 10, 12, 0.72)",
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
            aria-label={t("checkout.title")}
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(480px, 96vw)",
              maxHeight: "92vh",
              overflowY: "auto",
              background: isDark ? "#141418" : "#fff",
              color: isDark ? "#f5f5f4" : "#111",
              borderRadius: "20px",
              padding: "22px",
              boxShadow: "0 24px 64px rgba(0,0,0,0.4)",
              border: isDark ? "1px solid rgba(255,255,255,0.12)" : "1px solid rgba(0,0,0,0.08)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "14px" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "18px", fontWeight: "700", color: isDark ? "#f5f5f4" : "#111" }}>
                  {t("checkout.title")}
                </h2>
                <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: isDark ? "#a1a1aa" : "#666" }}>
                  {t("checkout.subtitle")}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t("prod.close")}
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  border: isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid #e5e5e5",
                  background: isDark ? "#23232c" : "#f7f7f7",
                  color: isDark ? "#f5f5f4" : "#111",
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
                background: isDark ? "#1c1c23" : "#faf8f5",
                border: isDark ? "1px solid rgba(214, 184, 156, 0.2)" : "1px solid #eadfd2",
                borderRadius: "12px",
                padding: "10px 12px",
                marginBottom: "14px",
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              {items.slice(0, 4).map((it, idx) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "12px", color: isDark ? "#e4e4e7" : "#222" }}>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <strong>×{it.qty || 1}</strong> {it.title}
                    {[it.selectedSize, it.selectedColor].filter(Boolean).length > 0 && (
                      <span style={{ color: isDark ? "#a1a1aa" : "#666" }}>
                        {" "}({[it.selectedSize, it.selectedColor].filter(Boolean).join(" / ")})
                      </span>
                    )}
                  </span>
                  <span style={{ fontWeight: "600", flexShrink: 0 }}>{formatUsd(it.price)}</span>
                </div>
              ))}
              {items.length > 4 && (
                <div style={{ fontSize: "11px", color: isDark ? "#a1a1aa" : "#777" }}>+{items.length - 4} more</div>
              )}
              {totalAmountUsd > 0 && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    borderTop: isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid #e7dfd4",
                    marginTop: "6px",
                    paddingTop: "6px",
                    fontSize: "13px",
                    fontWeight: "700",
                    color: isDark ? "#d6b89c" : "#3b2314",
                  }}
                >
                  <span>{t("checkout.totalDue")}</span>
                  <span>{formatUsd(totalAmountUsd)}</span>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={labelStyle}>{t("checkout.nameLabel")}</label>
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
                  <label style={labelStyle}>{t("checkout.emailLabel")}</label>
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
                  <label style={labelStyle}>{t("checkout.phoneLabel").replace("(optional)", "*")}</label>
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
                <label style={labelStyle}>{t("checkout.addressLabel")}</label>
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
                <label style={labelStyle}>{t("cart.orderNotes")}</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t("cart.orderNotesPlaceholder")}
                  style={inputStyle}
                />
              </div>

              {/* Payment Gateway Picker */}
              <div>
                <label style={labelStyle}>{t("cart.paymentMethod")}</label>
                <div style={{ display: "grid", gridTemplateColumns: gateways.paypal && gateways.stripe ? "1fr 1fr" : "1fr", gap: "8px" }}>
                  {gateways.stripe && (
                    <button
                      type="button"
                      onClick={() => setGateway("stripe")}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "10px",
                        border: gateway === "stripe"
                          ? isDark ? "2px solid #f5f5f4" : "2px solid #111"
                          : isDark ? "1px solid rgba(255,255,255,0.16)" : "1px solid #d4d4d8",
                        background: gateway === "stripe"
                          ? isDark ? "#f5f5f4" : "#111"
                          : isDark ? "#1d1d24" : "#fff",
                        color: gateway === "stripe"
                          ? isDark ? "#111" : "#fff"
                          : isDark ? "#f5f5f4" : "#111",
                        fontSize: "12.5px",
                        fontWeight: "700",
                        cursor: "pointer",
                      }}
                    >
                      {t("cart.cardStripe")}
                    </button>
                  )}
                  {gateways.paypal && (
                    <button
                      type="button"
                      onClick={() => setGateway("paypal")}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "10px",
                        border: gateway === "paypal"
                          ? "2px solid #0070ba"
                          : isDark ? "1px solid rgba(255,255,255,0.16)" : "1px solid #d4d4d8",
                        background: gateway === "paypal"
                          ? "#0070ba"
                          : isDark ? "#1d1d24" : "#fff",
                        color: gateway === "paypal"
                          ? "#fff"
                          : isDark ? "#7dc1f7" : "#003087",
                        fontSize: "12.5px",
                        fontWeight: "700",
                        cursor: "pointer",
                      }}
                    >
                      {t("cart.paypal")}
                    </button>
                  )}
                </div>
              </div>

              {currency === "AED" && gateway === "paypal" && gateways.paypal && (
                <div
                  style={{
                    fontSize: "11.5px",
                    lineHeight: 1.45,
                    color: isDark ? "#fde68a" : "#92400e",
                    background: isDark ? "rgba(146, 64, 14, 0.25)" : "#fffbeb",
                    border: isDark ? "1px solid rgba(251, 191, 36, 0.35)" : "1px solid #fde68a",
                    borderRadius: "10px",
                    padding: "8px 10px",
                  }}
                >
                  {t("cart.paypalAedNote", { usdAmount: `$${totalAmountUsd.toFixed(2)}` })}
                </div>
              )}

              <div
                style={{
                  fontSize: "11.5px",
                  lineHeight: 1.45,
                  color: isDark
                    ? totalQty > 20 ? "#fde68a" : "#e9d5c0"
                    : totalQty > 20 ? "#92400e" : "#3b2314",
                  background: isDark
                    ? totalQty > 20 ? "rgba(146, 64, 14, 0.22)" : "rgba(59, 35, 20, 0.32)"
                    : totalQty > 20 ? "#fffbeb" : "#faf5f0",
                  border: isDark
                    ? "1px solid rgba(214, 184, 156, 0.22)"
                    : totalQty > 20 ? "1px solid #fde68a" : "1px solid #eadfd2",
                  borderRadius: "10px",
                  padding: "8px 10px",
                }}
              >
                <strong>Handling Time:</strong>{" "}
                {totalQty > 20
                  ? `10–15 business days for orders over 20 units (${totalQty} units).`
                  : "3–5 business days (orders over 20 units require 10–15 business days handling)."}
              </div>

              <div
                style={{
                  fontSize: "12px",
                  color: isDark ? "#e4e4e7" : "#222",
                  background: isDark ? "#1c1c23" : "#fafafa",
                  border: isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid #e4e4e7",
                  borderRadius: "10px",
                  padding: "9px 11px",
                }}
              >
                <label style={{ display: "flex", alignItems: "flex-start", gap: "8px", cursor: "pointer", lineHeight: 1.4 }}>
                  <input
                    type="checkbox"
                    checked={acceptedPolicies}
                    onChange={(e) => {
                      setAcceptedPolicies(e.target.checked);
                      if (e.target.checked) setError("");
                    }}
                    style={{ marginTop: "2px", accentColor: "#3b2314", cursor: "pointer", flexShrink: 0 }}
                  />
                  <span>I have already read and accept the Shipping Policy and Return Policy.</span>
                </label>
                <div style={{ marginTop: "5px", marginLeft: "22px", fontSize: "11.5px", display: "flex", gap: "12px", flexWrap: "wrap" }}>
                  <Link href="/shipping-policy" style={{ color: isDark ? "#d6b89c" : "#3b2314", fontWeight: "600", textDecoration: "underline" }}>
                    {t("nav.shipping")}
                  </Link>
                  <Link href="/return-policy" style={{ color: isDark ? "#d6b89c" : "#3b2314", fontWeight: "600", textDecoration: "underline" }}>
                    {t("nav.returns")}
                  </Link>
                </div>
              </div>

              {error && (
                <div style={{ padding: "10px 12px", borderRadius: "10px", background: isDark ? "rgba(185,28,28,0.2)" : "#fef2f2", border: "1px solid rgba(248,113,113,0.4)", color: isDark ? "#fca5a5" : "#b91c1c", fontSize: "12.5px", fontWeight: "600" }}>
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !acceptedPolicies || (!gateways.stripe && !gateways.paypal)}
                style={{
                  marginTop: "4px",
                  width: "100%",
                  padding: "13px 16px",
                  borderRadius: "12px",
                  border: "none",
                  background: !acceptedPolicies
                    ? isDark ? "#2e2e38" : "#d4d4d8"
                    : gateway === "paypal"
                    ? "#0070ba"
                    : isDark ? "#3b2314" : "#111",
                  color: !acceptedPolicies && isDark ? "#71717a" : "#fff",
                  fontSize: "14px",
                  fontWeight: "700",
                  cursor: submitting || !acceptedPolicies ? "not-allowed" : "pointer",
                  opacity: submitting ? 0.72 : 1,
                }}
              >
                {submitting
                  ? t("cart.processing")
                  : gateway === "paypal"
                  ? t("checkout.payWithPaypal")
                  : t("checkout.payWithStripe")}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

