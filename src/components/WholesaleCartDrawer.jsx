// src/components/WholesaleCartDrawer.jsx
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useCustomer } from "@/context/CustomerContext";
import { formatCountdown, formatMoney, getWholesalePrice, parsePriceNumber } from "@/lib/wholesale";
import { normalizeColorHex } from "@/lib/productVariations";

function formatGuestExpiry(expiresAt, nowMs) {
  if (!expiresAt || !nowMs) return "2h";
  const remainingMs = Math.max(0, expiresAt - nowMs);
  const totalMins = Math.ceil(remainingMs / 60000);
  if (totalMins <= 0) return "0m";
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export default function WholesaleCartDrawer() {
  const {
    customer,
    cart: contextCart,
    isGuestCart,
    guestCartExpiresAt,
    offerStatus,
    cartSummary,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQty,
    updateCartItemNote,
    removeFromCart,
    openAuthForCheckout,
    setAuthModalMode,
    setAuthModalOpen,
    placeOrder,
  } = useCustomer();

  const [placing, setPlacing] = useState(false);
  const [orderErr, setOrderErr] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [noteDrafts, setNoteDrafts] = useState({});
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    if (!cartDrawerOpen || !isGuestCart) return;
    const rafId = window.requestAnimationFrame(() => {
      setNowMs(Date.now());
    });
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30 * 1000);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(timer);
    };
  }, [cartDrawerOpen, isGuestCart]);

  const countdown = formatCountdown(offerStatus.remainingMs);
  const cart = Array.isArray(contextCart) ? contextCart : (customer?.cart || []);
  const guestTimeLeft = formatGuestExpiry(guestCartExpiresAt, nowMs);

  const handleCheckout = async () => {
    setOrderErr("");
    if (!customer) {
      openAuthForCheckout("register");
      return;
    }
    if (!acceptedPolicies) {
      setOrderErr("Please check the box confirming you have read and accept the Shipping Policy and Return Policy.");
      return;
    }
    setPlacing(true);
    try {
      await placeOrder({
        shippingAddress: customer?.shippingAddress || "",
        notes: orderNote.trim(),
        acceptedPolicies: true,
      });
    } catch (err) {
      setOrderErr(err.message || "Could not start Stripe checkout");
      setPlacing(false);
    }
  };

  const handleSaveItemNote = async (item, itemKey) => {
    const draft = noteDrafts[itemKey];
    if (draft === undefined || draft === (item.note || "")) return;
    try {
      await updateCartItemNote(item, draft);
    } catch (err) {
      setOrderErr(err.message || "Could not save item note");
    }
  };

  return (
    <AnimatePresence>
      {cartDrawerOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setCartDrawerOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1150,
            background: "rgba(0, 0, 0, 0.25)",
            backdropFilter: "blur(8px)",
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "420px",
              height: "100dvh",
              maxHeight: "100%",
              background: "#fff",
              boxShadow: "-12px 0 40px rgba(0,0,0,0.12)",
              display: "flex",
              flexDirection: "column",
              fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
            }}
          >
            {/* Header */}
            <div style={{ padding: "18px 20px", borderBottom: "1px solid rgba(0,0,0,0.08)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "17px", fontWeight: "700", color: "#111" }}>
                  Wholesale Cart (50% Off)
                </h2>
                <span style={{ fontSize: "12px", color: "#666" }}>
                  {cartSummary.totalQty} item(s){isGuestCart && cart.length > 0 ? ` · Guest cart (${guestTimeLeft} left)` : ""}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Close cart"
                style={{ width: "34px", height: "34px", borderRadius: "50%", border: "none", background: "#f2f2f2", color: "#111", cursor: "pointer", fontSize: "20px", display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                ×
              </button>
            </div>

            {/* Countdown Banner */}
            <div style={{ padding: "13px 20px", background: offerStatus.isPromoActive ? "#3b2314" : "#27272a", color: "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", fontSize: "11.5px", gap: "8px" }}>
                <span style={{ fontWeight: "600", letterSpacing: "0.03em" }}>
                  {isGuestCart
                    ? "TEMPORARY CART · SAVED 2 HOURS"
                    : offerStatus.isPromoActive
                    ? "7-DAY WELCOME OFFER ACTIVE"
                    : "STANDARD WHOLESALE TIER"}
                </span>
                {isGuestCart ? (
                  <span style={{ fontFamily: "monospace", fontWeight: "700", background: "rgba(255,255,255,0.16)", padding: "2px 7px", borderRadius: "6px", flexShrink: 0 }}>
                    {guestTimeLeft}
                  </span>
                ) : (
                  offerStatus.isPromoActive && (
                    <span style={{ fontFamily: "monospace", fontWeight: "700", background: "rgba(255,255,255,0.15)", padding: "2px 7px", borderRadius: "6px", flexShrink: 0 }}>
                      {countdown.label}
                    </span>
                  )
                )}
              </div>
              <div style={{ fontSize: "12px", opacity: 0.92 }}>
                {cartSummary.meetsMinimum
                  ? `Minimum unlocked ($${cartSummary.minOrder}) — you save ${formatMoney(cartSummary.savings)}!`
                  : `Add ${formatMoney(cartSummary.remainingToMin)} more (wholesale) to reach your $${cartSummary.minOrder} minimum.`}
              </div>
              <div style={{ height: "6px", background: "rgba(255,255,255,0.2)", borderRadius: "999px", overflow: "hidden", marginTop: "8px" }}>
                <div style={{ height: "100%", width: `${cartSummary.progressPct}%`, background: cartSummary.meetsMinimum ? "#4ade80" : "#fbbf24", transition: "width 0.25s ease" }} />
              </div>
            </div>

            {/* Items */}
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain", padding: "16px 20px", display: "flex", flexDirection: "column", gap: "12px" }}>
              {orderErr && (
                <div style={{ padding: "12px", borderRadius: "12px", background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: "12.5px" }}>
                  {orderErr}
                </div>
              )}

              {isGuestCart && cart.length > 0 && (
                <div style={{ padding: "10px 12px", borderRadius: "11px", background: "#faf5f0", border: "1px solid rgba(59,35,20,0.14)", fontSize: "11.5px", color: "#3b2314", lineHeight: 1.45 }}>
                  Items stay in your temporary cart for <strong>2 hours</strong> without an account. Sign in or create an account when you&apos;re ready to checkout.
                </div>
              )}

              {cart.length === 0 ? (
                <div style={{ textAlign: "center", color: "#555", padding: "44px 16px", fontSize: "13.5px", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
                  <div style={{ width: "52px", height: "52px", borderRadius: "50%", background: "#f4f1ee", color: "#3b2314", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                      <line x1="3" y1="6" x2="21" y2="6" />
                      <path d="M16 10a4 4 0 0 1-8 0" />
                    </svg>
                  </div>
                  <div style={{ lineHeight: 1.5 }}>
                    <strong style={{ color: "#111", display: "block", fontSize: "15px", marginBottom: "4px" }}>
                      Your cart is empty
                    </strong>
                    {isGuestCart
                      ? "Add any product to your cart — no account needed. Guest items stay saved for 2 hours."
                      : <>Select any product and click <strong>Add to Cart</strong> or <strong>Unlock 50%</strong> to add it.</>}
                  </div>
                  {isGuestCart && (
                    <div style={{ display: "flex", gap: "8px", width: "100%", maxWidth: "280px", marginTop: "4px" }}>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthModalMode("login");
                          setAuthModalOpen(true);
                        }}
                        style={{
                          flex: 1,
                          padding: "11px 12px",
                          borderRadius: "10px",
                          border: "1px solid #d4d4d8",
                          background: "#fff",
                          color: "#111",
                          fontSize: "13px",
                          fontWeight: "600",
                          cursor: "pointer",
                        }}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthModalMode("register");
                          setAuthModalOpen(true);
                        }}
                        style={{
                          flex: 1,
                          padding: "11px 12px",
                          borderRadius: "10px",
                          border: "none",
                          background: "#3b2314",
                          color: "#fff",
                          fontSize: "13px",
                          fontWeight: "600",
                          cursor: "pointer",
                        }}
                      >
                        Register
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                cart.map((item, idx) => {
                  const retail = parsePriceNumber(item.retailPrice || item.price);
                  const wholesale = getWholesalePrice(retail);
                  const itemKey = `${item.key || item.sku || item.title}-${idx}`;
                  const draftVal = noteDrafts[itemKey] !== undefined ? noteDrafts[itemKey] : (item.note || "");
                  return (
                    <div key={itemKey} style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "10px", border: "1px solid rgba(0,0,0,0.07)", borderRadius: "12px" }}>
                      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                        <img src={item.image_url} alt="" style={{ width: "56px", height: "56px", borderRadius: "8px", objectFit: "cover", background: "#f4f4f4", flexShrink: 0 }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: "12.5px", fontWeight: "600", color: "#111", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {item.title}
                          </div>
                          {item.sku && <div style={{ fontSize: "10.5px", color: "#888" }}>SKU: {item.sku}</div>}
                          {(item.selectedSize || item.selectedColor) && (
                            <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginTop: "3px" }}>
                              {item.selectedSize && (
                                <span style={{ fontSize: "10px", fontWeight: "600", background: "#f3f4f6", color: "#333", padding: "2px 6px", borderRadius: "5px" }}>
                                  Size: {item.selectedSize}
                                </span>
                              )}
                              {item.selectedColor && (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "10px", fontWeight: "600", background: "#faf5f0", color: "#3b2314", padding: "2px 6px", borderRadius: "5px", border: "1px solid rgba(59,35,20,0.16)" }}>
                                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: normalizeColorHex(item.selectedColor), border: "1px solid rgba(0,0,0,0.25)" }} />
                                  {item.selectedColor}
                                </span>
                              )}
                            </div>
                          )}
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "4px", fontSize: "12px" }}>
                            <span style={{ fontWeight: "700", color: "#3b2314" }}>{formatMoney(wholesale)}</span>
                            <span style={{ color: "#999", textDecoration: "line-through", fontSize: "11px" }}>{formatMoney(retail)}</span>
                          </div>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "4px", background: "#f3f3f3", borderRadius: "8px", padding: "2px" }}>
                            <button type="button" onClick={() => updateCartQty(item, (item.qty || 1) - 1)} style={qtyBtnStyle} aria-label="Decrease quantity">−</button>
                            <span style={{ fontSize: "12.5px", fontWeight: "700", color: "#111", minWidth: "20px", textAlign: "center" }}>{item.qty || 1}</span>
                            <button type="button" onClick={() => updateCartQty(item, (item.qty || 1) + 1)} style={qtyBtnStyle} aria-label="Increase quantity">+</button>
                          </div>
                          <button type="button" onClick={() => removeFromCart(item)} style={{ border: "none", background: "transparent", color: "#dc2626", fontSize: "11px", cursor: "pointer" }}>
                            Remove
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={draftVal}
                        onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [itemKey]: e.target.value }))}
                        onBlur={() => handleSaveItemNote(item, itemKey)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                          }
                        }}
                        placeholder="Add color or personalization note for this item..."
                        maxLength={300}
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "6px 9px",
                          fontSize: "11.5px",
                          borderRadius: "8px",
                          border: "1px solid rgba(0,0,0,0.1)",
                          background: item.note ? "#fffaf5" : "#fafafa",
                          color: "#222",
                          outline: "none",
                        }}
                      />
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer totals */}
            <div style={{ padding: "16px 22px", paddingBottom: "max(16px, env(safe-area-inset-bottom))", borderTop: "1px solid rgba(0,0,0,0.08)", background: "#fafafa", display: "flex", flexDirection: "column", gap: "10px" }}>
              {cart.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <label style={{ fontSize: "11px", fontWeight: "600", color: "#555" }}>
                    Order Note / Preferred Colors or Personalization
                  </label>
                  <textarea
                    rows={2}
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    placeholder="e.g. Colors preferred, custom name/monogram, sizing request..."
                    maxLength={480}
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "8px 10px",
                      borderRadius: "9px",
                      border: "1px solid rgba(0,0,0,0.12)",
                      fontSize: "12px",
                      resize: "none",
                      outline: "none",
                      background: "#fff",
                      color: "#111",
                    }}
                  />
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: "#666" }}>
                <span>Retail Value</span>
                <span style={{ textDecoration: "line-through" }}>{formatMoney(cartSummary.retailTotal)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: "#15803d", fontWeight: "600" }}>
                <span>50% Wholesale Savings</span>
                <span>−{formatMoney(cartSummary.savings)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "16px", fontWeight: "700", color: "#111" }}>
                <span>Wholesale Total</span>
                <span>{formatMoney(cartSummary.wholesaleTotal)}</span>
              </div>
              {cart.length > 0 && (
                <div
                  style={{
                    fontSize: "11.5px",
                    lineHeight: 1.45,
                    color: cartSummary.totalQty > 20 ? "#92400e" : "#3b2314",
                    background: cartSummary.totalQty > 20 ? "#fffbeb" : "#faf5f0",
                    border: cartSummary.totalQty > 20 ? "1px solid #fde68a" : "1px solid #eadfd2",
                    borderRadius: "10px",
                    padding: "8px 10px",
                  }}
                >
                  <strong>Handling Time:</strong>{" "}
                  {cartSummary.totalQty > 20
                    ? `10–15 business days for wholesale orders over 20 units (${cartSummary.totalQty} units in cart).`
                    : "3–5 business days (orders over 20 units require 10–15 business days handling)."}
                </div>
              )}
              {!isGuestCart && cart.length > 0 && (
                <div style={{ fontSize: "12px", color: "#222", background: "#fff", border: "1px solid rgba(0,0,0,0.1)", borderRadius: "10px", padding: "9px 10px" }}>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: "8px", cursor: "pointer", lineHeight: 1.4 }}>
                    <input
                      type="checkbox"
                      checked={acceptedPolicies}
                      onChange={(e) => {
                        setAcceptedPolicies(e.target.checked);
                        if (e.target.checked) setOrderErr("");
                      }}
                      style={{ marginTop: "2px", accentColor: "#3b2314", cursor: "pointer", flexShrink: 0 }}
                    />
                    <span>I have already read and accept the Shipping Policy and Return Policy.</span>
                  </label>
                  <div style={{ marginTop: "5px", marginLeft: "22px", fontSize: "11px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    <Link
                      href="/shipping-policy"
                      onClick={() => setCartDrawerOpen(false)}
                      style={{ color: "#3b2314", fontWeight: "600", textDecoration: "underline" }}
                    >
                      Shipping Policy
                    </Link>
                    <Link
                      href="/return-policy"
                      onClick={() => setCartDrawerOpen(false)}
                      style={{ color: "#3b2314", fontWeight: "600", textDecoration: "underline" }}
                    >
                      Return Policy
                    </Link>
                  </div>
                </div>
              )}
              {isGuestCart && cart.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={handleCheckout}
                    style={{
                      background: "#111",
                      color: "#fff",
                      border: "none",
                      borderRadius: "12px",
                      padding: "13px",
                      fontSize: "13.5px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    {cartSummary.meetsMinimum
                      ? `Checkout — Sign In / Register (${formatMoney(cartSummary.wholesaleTotal)})`
                      : `Sign In / Create Account to Checkout`}
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthForCheckout("login")}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "#3b2314",
                      fontSize: "12px",
                      fontWeight: "600",
                      textDecoration: "underline",
                      cursor: "pointer",
                      padding: "2px 0",
                    }}
                  >
                    Already have an account? Sign In
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!cartSummary.meetsMinimum || !acceptedPolicies || placing}
                  onClick={handleCheckout}
                  style={{
                    background: cartSummary.meetsMinimum && acceptedPolicies ? "#111" : "#d4d4d8",
                    color: "#fff",
                    border: "none",
                    borderRadius: "12px",
                    padding: "13px",
                    fontSize: "13.5px",
                    fontWeight: "600",
                    cursor: cartSummary.meetsMinimum && acceptedPolicies && !placing ? "pointer" : "not-allowed",
                  }}
                >
                  {placing
                    ? "Redirecting to Stripe..."
                    : cartSummary.meetsMinimum
                    ? `Pay with Stripe (${formatMoney(cartSummary.wholesaleTotal)})`
                    : `Reach $${cartSummary.minOrder} Min to Unlock Checkout`}
                </button>
              )}
              <div style={{ textAlign: "center", fontSize: "11px", color: "#777" }}>
                Secure payment powered by Stripe · Orders confirmed after payment
              </div>
              <Link
                href="/account"
                onClick={() => setCartDrawerOpen(false)}
                style={{ textAlign: "center", fontSize: "12px", color: "#555", textDecoration: "underline" }}
              >
                Open Buyer Dashboard (Orders, Watchlist &amp; Support)
              </Link>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const qtyBtnStyle = {
  width: "22px",
  height: "22px",
  border: "none",
  borderRadius: "6px",
  background: "#fff",
  cursor: "pointer",
  fontSize: "13px",
  fontWeight: "600",
  color: "#111",
};