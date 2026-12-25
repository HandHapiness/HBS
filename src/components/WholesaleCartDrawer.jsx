// src/components/WholesaleCartDrawer.jsx
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";
import { formatCountdown, getWholesalePrice, parsePriceNumber } from "@/lib/wholesale";
import { normalizeColorHex } from "@/lib/productVariations";
import BuyNowCheckoutModal from "@/components/BuyNowCheckoutModal";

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

  const { isDark, t, currency, formatUsd } = useStorefront();

  const [placing, setPlacing] = useState(false);
  const [orderErr, setOrderErr] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [showOrderNote, setShowOrderNote] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [openItemNotes, setOpenItemNotes] = useState({});
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [retailCheckoutOpen, setRetailCheckoutOpen] = useState(false);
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
        currency,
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

  const surfaceBg = isDark ? "#121216" : "#ffffff";
  const footerBg = isDark ? "#18181f" : "#fafafa";
  const cardBorder = isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid rgba(0,0,0,0.07)";
  const primaryText = isDark ? "#f5f5f4" : "#111111";
  const mutedText = isDark ? "#a1a1aa" : "#666666";
  const brandText = isDark ? "#d6b89c" : "#3b2314";
  const inputBg = isDark ? "#1e1e26" : "#ffffff";

  const retailCheckoutItems = cart.map((item) => {
    const retailUnit = parsePriceNumber(item.retailPrice || item.price);
    return {
      title: item.title || "Handmade Product",
      sku: item.sku || "",
      price: retailUnit > 0 ? `$${retailUnit}` : (item.retailPrice || item.price || "$0"),
      image_url: item.image_url || "",
      qty: Math.max(1, parseInt(item.qty, 10) || 1),
      selectedSize: item.selectedSize || "",
      selectedColor: item.selectedColor || "",
      note: item.note || "",
    };
  });

  return (
    <>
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
            zIndex: 2300,
            background: isDark ? "rgba(0, 0, 0, 0.6)" : "rgba(0, 0, 0, 0.25)",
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
              background: surfaceBg,
              color: primaryText,
              boxShadow: isDark ? "-12px 0 48px rgba(0,0,0,0.6)" : "-12px 0 40px rgba(0,0,0,0.12)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
            }}
          >
            {/* Header */}
            <div style={{ padding: "14px 18px", borderBottom: cardBorder, display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "16px", fontWeight: "700", color: primaryText }}>
                  {t("cart.title")} ({t("prod.wholesaleOff")})
                </h2>
                <span style={{ fontSize: "12px", color: mutedText }}>
                  {t("cart.guestSubtitle", { count: cartSummary.totalQty })}
                  {isGuestCart && cart.length > 0 ? ` · ${guestTimeLeft}` : ""}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label={t("prod.close")}
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "50%",
                  border: "none",
                  background: isDark ? "#272730" : "#f2f2f2",
                  color: primaryText,
                  cursor: "pointer",
                  fontSize: "20px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ×
              </button>
            </div>

            {/* Countdown Banner (Branded Leather Brown) */}
            <div style={{ padding: "10px 18px", background: offerStatus.isPromoActive ? "#3b2314" : "#27272a", color: "#f8f3ed", flexShrink: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", fontSize: "11.5px", gap: "8px" }}>
                <span style={{ fontWeight: "600", letterSpacing: "0.03em" }}>
                  {isGuestCart
                    ? t("cart.guestBannerTitle")
                    : offerStatus.isPromoActive
                    ? t("auth.welcomeBadge")
                    : t("nav.wholesaleAccount")}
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
                  ? t("cart.minReached", { min: formatUsd(cartSummary.minOrder) })
                  : t("cart.unlockMoreSavings", {
                      remaining: formatUsd(cartSummary.remainingToMin),
                      min: formatUsd(cartSummary.minOrder),
                    })}
              </div>
              <div style={{ height: "6px", background: "rgba(255,255,255,0.2)", borderRadius: "999px", overflow: "hidden", marginTop: "8px" }}>
                <div style={{ height: "100%", width: `${cartSummary.progressPct}%`, background: cartSummary.meetsMinimum ? "#4ade80" : "#fbbf24", transition: "width 0.25s ease" }} />
              </div>
            </div>

            {/* Scrollable Body: Products + Order Note + Breakdown */}
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain", padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
              {orderErr && (
                <div style={{ padding: "12px", borderRadius: "12px", background: isDark ? "rgba(220,38,38,0.18)" : "#fef2f2", border: isDark ? "1px solid rgba(248,113,113,0.35)" : "1px solid #fecaca", color: isDark ? "#fca5a5" : "#b91c1c", fontSize: "12.5px" }}>
                  {orderErr}
                </div>
              )}

              {isGuestCart && cart.length > 0 && (
                <div style={{ padding: "10px 12px", borderRadius: "11px", background: isDark ? "rgba(59,35,20,0.32)" : "#faf5f0", border: isDark ? "1px solid rgba(214,184,156,0.24)" : "1px solid rgba(59,35,20,0.14)", fontSize: "11.5px", color: brandText, lineHeight: 1.45 }}>
                  {t("cart.guestBannerBody")}
                </div>
              )}

              {cart.length === 0 ? (
                <div style={{ textAlign: "center", color: mutedText, padding: "44px 16px", fontSize: "13.5px", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
                  <div style={{ width: "52px", height: "52px", borderRadius: "50%", background: isDark ? "rgba(59,35,20,0.4)" : "#f4f1ee", color: brandText, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                      <line x1="3" y1="6" x2="21" y2="6" />
                      <path d="M16 10a4 4 0 0 1-8 0" />
                    </svg>
                  </div>
                  <div style={{ lineHeight: 1.5 }}>
                    <strong style={{ color: primaryText, display: "block", fontSize: "15px", marginBottom: "4px" }}>
                      {t("cart.emptyTitle")}
                    </strong>
                    {t("cart.emptyBody")}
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
                          border: isDark ? "1px solid rgba(255,255,255,0.16)" : "1px solid #d4d4d8",
                          background: isDark ? "#1e1e26" : "#fff",
                          color: primaryText,
                          fontSize: "13px",
                          fontWeight: "600",
                          cursor: "pointer",
                        }}
                      >
                        {t("auth.tabSignIn")}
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
                          color: "#f8f3ed",
                          fontSize: "13px",
                          fontWeight: "600",
                          cursor: "pointer",
                        }}
                      >
                        {t("auth.tabCreate")}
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
                  const isNoteOpen = Boolean(openItemNotes[itemKey]);
                  const hasSavedNote = Boolean(String(draftVal || "").trim());
                  return (
                    <div key={itemKey} style={{ flexShrink: 0, display: "flex", flexDirection: "column", gap: "6px", padding: "10px", border: cardBorder, background: isDark ? "#18181f" : "#ffffff", borderRadius: "12px" }}>
                      <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.image_url} alt="" style={{ width: "54px", height: "54px", borderRadius: "8px", objectFit: "cover", background: isDark ? "#23232c" : "#f4f4f4", flexShrink: 0 }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: "12.5px", fontWeight: "600", color: primaryText, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {item.title}
                          </div>
                          {item.sku && <div style={{ fontSize: "10.5px", color: mutedText }}>{t("prod.sku")}: {item.sku}</div>}
                          {(item.selectedSize || item.selectedColor) && (
                            <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginTop: "3px" }}>
                              {item.selectedSize && (
                                <span style={{ fontSize: "10px", fontWeight: "600", background: isDark ? "#272732" : "#f3f4f6", color: isDark ? "#e4e4e7" : "#333", padding: "2px 6px", borderRadius: "5px" }}>
                                  {t("prod.size")}: {item.selectedSize}
                                </span>
                              )}
                              {item.selectedColor && (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "10px", fontWeight: "600", background: isDark ? "rgba(59,35,20,0.4)" : "#faf5f0", color: brandText, padding: "2px 6px", borderRadius: "5px", border: isDark ? "1px solid rgba(214,184,156,0.25)" : "1px solid rgba(59,35,20,0.16)" }}>
                                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: normalizeColorHex(item.selectedColor), border: "1px solid rgba(255,255,255,0.28)" }} />
                                  {item.selectedColor}
                                </span>
                              )}
                            </div>
                          )}
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginTop: "4px", flexWrap: "wrap" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                              <span style={{ fontWeight: "700", color: brandText }}>{formatUsd(wholesale)}</span>
                              <span style={{ color: mutedText, textDecoration: "line-through", fontSize: "11px" }}>{formatUsd(retail)}</span>
                            </div>
                            {!isNoteOpen && (
                              <button
                                type="button"
                                onClick={() => setOpenItemNotes((prev) => ({ ...prev, [itemKey]: true }))}
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  color: hasSavedNote ? brandText : mutedText,
                                  fontSize: "11px",
                                  fontWeight: "600",
                                  cursor: "pointer",
                                  padding: "1px 0",
                                  textDecoration: "underline",
                                  textUnderlineOffset: "2px",
                                }}
                              >
                                {hasSavedNote ? t("cart.editNote") : `+ ${t("cart.addNote")}`}
                              </button>
                            )}
                          </div>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px", flexShrink: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "4px", background: isDark ? "#272730" : "#f3f3f3", borderRadius: "8px", padding: "2px" }}>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item, (item.qty || 1) - 1)}
                              style={{ ...qtyBtnStyle, background: isDark ? "#18181f" : "#fff", color: primaryText }}
                              aria-label="Decrease quantity"
                            >
                              −
                            </button>
                            <span style={{ fontSize: "12.5px", fontWeight: "700", color: primaryText, minWidth: "20px", textAlign: "center" }}>{item.qty || 1}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item, (item.qty || 1) + 1)}
                              style={{ ...qtyBtnStyle, background: isDark ? "#18181f" : "#fff", color: primaryText }}
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
                          </div>
                          <button type="button" onClick={() => removeFromCart(item)} style={{ border: "none", background: "transparent", color: isDark ? "#f87171" : "#dc2626", fontSize: "11px", cursor: "pointer" }}>
                            {t("cart.remove")}
                          </button>
                        </div>
                      </div>
                      {!isNoteOpen && hasSavedNote && (
                        <div
                          onClick={() => setOpenItemNotes((prev) => ({ ...prev, [itemKey]: true }))}
                          style={{
                            fontSize: "11px",
                            color: brandText,
                            background: isDark ? "rgba(59,35,20,0.28)" : "#fffaf5",
                            border: isDark ? "1px solid rgba(214,184,156,0.22)" : "1px solid rgba(59,35,20,0.12)",
                            borderRadius: "7px",
                            padding: "4px 8px",
                            cursor: "pointer",
                            wordBreak: "break-word",
                          }}
                        >
                          {draftVal}
                        </div>
                      )}
                      {isNoteOpen && (
                        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                          <input
                            type="text"
                            autoFocus
                            value={draftVal}
                            onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [itemKey]: e.target.value }))}
                            onBlur={() => handleSaveItemNote(item, itemKey)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                handleSaveItemNote(item, itemKey);
                                setOpenItemNotes((prev) => ({ ...prev, [itemKey]: false }));
                              }
                            }}
                            placeholder={t("prod.notePlaceholder")}
                            maxLength={300}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              boxSizing: "border-box",
                              padding: "6px 9px",
                              fontSize: "11.5px",
                              borderRadius: "8px",
                              border: isDark ? "1px solid rgba(255,255,255,0.16)" : "1px solid rgba(0,0,0,0.14)",
                              background: isDark ? "#121216" : item.note ? "#fffaf5" : "#fafafa",
                              color: primaryText,
                              outline: "none",
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              handleSaveItemNote(item, itemKey);
                              setOpenItemNotes((prev) => ({ ...prev, [itemKey]: false }));
                            }}
                            style={{
                              border: "none",
                              borderRadius: "8px",
                              background: "#3b2314",
                              color: "#f8f3ed",
                              fontSize: "11px",
                              fontWeight: "600",
                              padding: "6px 10px",
                              cursor: "pointer",
                              flexShrink: 0,
                            }}
                          >
                            {t("cart.done")}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {/* Order Note Toggle + Breakdown (Scrolls naturally below products so products stay visible) */}
              {cart.length > 0 && (
                <div style={{ flexShrink: 0, display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px", paddingTop: "10px", borderTop: cardBorder }}>
                  {!showOrderNote ? (
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                      <button
                        type="button"
                        onClick={() => setShowOrderNote(true)}
                        style={{
                          border: "none",
                          background: "transparent",
                          color: orderNote.trim() ? brandText : mutedText,
                          fontSize: "12px",
                          fontWeight: "600",
                          cursor: "pointer",
                          padding: "2px 0",
                          textDecoration: "underline",
                          textUnderlineOffset: "2px",
                        }}
                      >
                        {orderNote.trim() ? t("cart.editNote") : `+ ${t("cart.addOrderNote")}`}
                      </button>
                      {orderNote.trim() && (
                        <span style={{ fontSize: "11px", color: mutedText, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "60%" }}>
                          {orderNote.trim()}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <label style={{ fontSize: "11px", fontWeight: "600", color: mutedText }}>
                          {t("cart.orderNotes")}
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowOrderNote(false)}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: brandText,
                            fontSize: "11px",
                            fontWeight: "600",
                            cursor: "pointer",
                            padding: 0,
                          }}
                        >
                          {t("cart.done")}
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        autoFocus
                        value={orderNote}
                        onChange={(e) => setOrderNote(e.target.value)}
                        placeholder={t("cart.orderNotesPlaceholder")}
                        maxLength={480}
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "8px 10px",
                          borderRadius: "9px",
                          border: isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.12)",
                          fontSize: "12px",
                          resize: "none",
                          outline: "none",
                          background: inputBg,
                          color: primaryText,
                        }}
                      />
                    </div>
                  )}

                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: mutedText }}>
                    <span>{t("cart.retailSubtotal")}</span>
                    <span style={{ textDecoration: "line-through" }}>{formatUsd(cartSummary.retailTotal)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: isDark ? "#4ade80" : "#15803d", fontWeight: "600" }}>
                    <span>{t("prod.wholesaleOff")}</span>
                    <span>−{formatUsd(cartSummary.savings)}</span>
                  </div>
                  <div
                    style={{
                      fontSize: "11.5px",
                      lineHeight: 1.4,
                      color: cartSummary.totalQty > 20 ? (isDark ? "#fcd34d" : "#92400e") : brandText,
                      background: cartSummary.totalQty > 20
                        ? (isDark ? "rgba(245,158,11,0.14)" : "#fffbeb")
                        : (isDark ? "rgba(59,35,20,0.34)" : "#faf5f0"),
                      border: cartSummary.totalQty > 20
                        ? (isDark ? "1px solid rgba(252,211,77,0.3)" : "1px solid #fde68a")
                        : (isDark ? "1px solid rgba(214,184,156,0.22)" : "1px solid #eadfd2"),
                      borderRadius: "9px",
                      padding: "7px 10px",
                    }}
                  >
                    <strong>{t("prod.shipping")}:</strong>{" "}
                    {cartSummary.totalQty > 20
                      ? `10–15 business days (${cartSummary.totalQty} units)`
                      : "3–5 business days (>20 units: 10–15 days)"}
                  </div>
                  <Link
                    href="/account"
                    onClick={() => setCartDrawerOpen(false)}
                    style={{ textAlign: "center", fontSize: "11.5px", color: mutedText, textDecoration: "underline", paddingTop: "2px" }}
                  >
                    {t("nav.myAccount")}
                  </Link>
                </div>
              )}
            </div>

            {/* Compact Sticky Bottom Checkout Bar */}
            <div style={{ flexShrink: 0, padding: "11px 18px", paddingBottom: "max(12px, env(safe-area-inset-bottom))", borderTop: cardBorder, background: footerBg, display: "flex", flexDirection: "column", gap: "8px", boxShadow: isDark ? "0 -6px 20px rgba(0,0,0,0.35)" : "0 -6px 18px rgba(0,0,0,0.06)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "15px", fontWeight: "700", color: primaryText }}>
                <span>{t("cart.wholesaleSubtotal")}</span>
                <span>{formatUsd(cartSummary.wholesaleTotal)}</span>
              </div>
              {!isGuestCart && cart.length > 0 && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", fontSize: "11.5px", color: primaryText, flexWrap: "wrap" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "7px", cursor: "pointer", lineHeight: 1.3 }}>
                    <input
                      type="checkbox"
                      checked={acceptedPolicies}
                      onChange={(e) => {
                        setAcceptedPolicies(e.target.checked);
                        if (e.target.checked) setOrderErr("");
                      }}
                      style={{ accentColor: "#3b2314", cursor: "pointer", flexShrink: 0 }}
                    />
                    <span>I accept {t("nav.shipping")} &amp; {t("nav.returns")}</span>
                  </label>
                  <div style={{ display: "flex", gap: "8px", fontSize: "11px" }}>
                    <Link
                      href="/shipping-policy"
                      onClick={() => setCartDrawerOpen(false)}
                      style={{ color: brandText, fontWeight: "600", textDecoration: "underline" }}
                    >
                      {t("nav.shipping")}
                    </Link>
                    <Link
                      href="/return-policy"
                      onClick={() => setCartDrawerOpen(false)}
                      style={{ color: brandText, fontWeight: "600", textDecoration: "underline" }}
                    >
                      {t("nav.returns")}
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
                      background: "#3b2314",
                      color: "#f8f3ed",
                      border: "none",
                      borderRadius: "12px",
                      padding: "13px",
                      fontSize: "13.5px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    {t("cart.signInToCheckout")} ({formatUsd(cartSummary.wholesaleTotal)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRetailCheckoutOpen(true)}
                    style={{
                      background: isDark ? "#f5f5f4" : "#111111",
                      color: isDark ? "#111111" : "#ffffff",
                      border: "none",
                      borderRadius: "12px",
                      padding: "11px",
                      fontSize: "13px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    {t("cart.payRegularPrice")} ({formatUsd(cartSummary.retailTotal)})
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthForCheckout("login")}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: brandText,
                      fontSize: "12px",
                      fontWeight: "600",
                      textDecoration: "underline",
                      cursor: "pointer",
                      padding: "2px 0",
                    }}
                  >
                    {t("auth.tabSignIn")}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={!cartSummary.meetsMinimum || !acceptedPolicies || placing}
                    onClick={handleCheckout}
                    style={{
                      background: cartSummary.meetsMinimum && acceptedPolicies
                        ? "#3b2314"
                        : isDark
                          ? "#2c2c34"
                          : "#d4d4d8",
                      color: "#f8f3ed",
                      border: "none",
                      borderRadius: "12px",
                      padding: "13px",
                      fontSize: "13.5px",
                      fontWeight: "600",
                      cursor: cartSummary.meetsMinimum && acceptedPolicies && !placing ? "pointer" : "not-allowed",
                    }}
                  >
                    {placing
                      ? t("cart.processing")
                      : cartSummary.meetsMinimum
                      ? `${t("cart.checkoutWholesale")} (${formatUsd(cartSummary.wholesaleTotal)})`
                      : t("cart.unlockMoreSavings", {
                          remaining: formatUsd(cartSummary.remainingToMin),
                          min: formatUsd(cartSummary.minOrder),
                        })}
                  </button>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setRetailCheckoutOpen(true)}
                      style={{
                        background: isDark ? "#f5f5f4" : "#111111",
                        color: isDark ? "#111111" : "#ffffff",
                        border: "none",
                        borderRadius: "12px",
                        padding: "11px",
                        fontSize: "13px",
                        fontWeight: "600",
                        cursor: "pointer",
                      }}
                    >
                      {t("cart.payRegularPrice")} ({formatUsd(cartSummary.retailTotal)})
                    </button>
                  )}
                </>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>

    <BuyNowCheckoutModal
      open={retailCheckoutOpen}
      items={retailCheckoutItems}
      onClose={() => setRetailCheckoutOpen(false)}
      fallbackStripeEnabled={true}
    />
    </>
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