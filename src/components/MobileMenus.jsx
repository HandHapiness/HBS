import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";
import { SMART_COLLECTION_NAMES as COLLECTION_NAMES } from "@/lib/smartCollections";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";

// Top-Right mobile hamburger menu & Bottom-Left icon-only Cart + Account buttons
export default function MobileMenus({
  onContactClick,
  activeCollectionIdx = 0,
  onCollectionSwitch,
}) {
  const [openMenu, setOpenMenu] = useState(null); // "top" | null
  const {
    customer,
    cartSummary,
    setCartDrawerOpen,
    setAuthModalMode,
    setAuthModalOpen,
    openUnlockWholesale,
  } = useCustomer();

  const {
    isDark,
    toggleTheme,
    language,
    setLanguage,
    currency,
    setCurrency,
    preferences,
    t,
    tLabel,
  } = useStorefront();

  const cartQty = cartSummary?.totalQty || 0;

  const closeAll = () => setOpenMenu(null);

  const handleSelectCollection = (idx) => {
    if (onCollectionSwitch) onCollectionSwitch(idx);
    closeAll();
  };

  const handleChat = () => {
    closeAll();
    if (onContactClick) onContactClick();
  };

  const handleAccount = () => {
    closeAll();
    setAuthModalMode("login");
    setAuthModalOpen(true);
  };

  const handleCart = () => {
    closeAll();
    setCartDrawerOpen(true);
  };

  const handleWholesale = () => {
    closeAll();
    openUnlockWholesale(null);
  };

  const enabledLangs = SUPPORTED_LANGUAGES.filter((l) =>
    (preferences?.enabledLanguages || ["en", "fr", "ar", "es", "de"]).includes(l.code)
  );
  const enabledCurrencies = SUPPORTED_CURRENCIES.filter((c) =>
    (preferences?.enabledCurrencies || ["USD", "EUR", "GBP", "AED"]).includes(c.code)
  );

  return (
    <>
      {/* Top-Right Hamburger Button (mobile <= 1060px) */}
      <button
        type="button"
        className="mobile-hamburger mobile-hamburger-top"
        aria-label={t("header.openMenu")}
        aria-expanded={openMenu === "top"}
        onClick={() => setOpenMenu((cur) => (cur === "top" ? null : "top"))}
      >
        <HamburgerIcon isOpen={openMenu === "top"} />
      </button>

      {/* Bottom-Left Icon-Only Cart + Account Actions (mobile <= 820px) */}
      <div className="mobile-bottom-actions" aria-label="Cart and Account">
        <button
          type="button"
          className="mobile-icon-btn mobile-icon-cart"
          aria-label={`${t("nav.cart")} (${cartQty})`}
          onClick={handleCart}
        >
          <CartIcon />
          {cartQty > 0 && <span className="mobile-cart-dot">{cartQty}</span>}
        </button>

        {customer ? (
          <Link
            href="/account"
            className="mobile-icon-btn mobile-icon-account"
            aria-label={t("nav.myAccount")}
            onClick={closeAll}
          >
            <AccountIcon />
            <span className="mobile-account-dot" aria-hidden="true" />
          </Link>
        ) : (
          <button
            type="button"
            className="mobile-icon-btn mobile-icon-account"
            aria-label={t("nav.account")}
            onClick={handleAccount}
          >
            <AccountIcon />
          </button>
        )}
      </div>

      {/* Backdrop + Collapsible Top Drawer */}
      <AnimatePresence>
        {openMenu === "top" && (
          <motion.div
            key="mobile-menu-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeAll}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1200,
              background: isDark ? "rgba(0, 0, 0, 0.56)" : "rgba(0, 0, 0, 0.34)",
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-start",
              alignItems: "flex-end",
              padding: "68px 12px 16px 12px",
            }}
          >
            <motion.aside
              key="mobile-drawer-top"
              initial={{ opacity: 0, y: -18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -18, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="mobile-menu-panel"
            >
              <div className="mobile-menu-header">
                <span>{t("nav.allPolicies")}</span>
                <button
                  type="button"
                  onClick={closeAll}
                  className="mobile-menu-close"
                  aria-label={t("header.closeMenu")}
                >
                  ×
                </button>
              </div>

              {/* Theme, Language & Currency Preferences */}
              {(preferences?.allowDarkMode ||
                (preferences?.allowLanguageSwitch && enabledLangs.length > 1) ||
                (preferences?.allowCurrencySwitch && enabledCurrencies.length > 1)) && (
                <div className="mobile-menu-section">
                  <div className="mobile-menu-section-title">
                    {t("prefs.language")} · {t("prefs.currency")} · {t("prefs.appearance")}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
                    {preferences?.allowLanguageSwitch && enabledLangs.length > 1 && (
                      <select
                        aria-label={t("prefs.language")}
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="mobile-menu-select"
                      >
                        {enabledLangs.map((langObj) => (
                          <option key={langObj.code} value={langObj.code}>
                            {langObj.short} — {langObj.nativeName}
                          </option>
                        ))}
                      </select>
                    )}

                    {preferences?.allowCurrencySwitch && enabledCurrencies.length > 1 && (
                      <select
                        aria-label={t("prefs.currency")}
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="mobile-menu-select"
                      >
                        {enabledCurrencies.map((cur) => (
                          <option key={cur.code} value={cur.code}>
                            {cur.code} ({cur.symbol.trim()})
                          </option>
                        ))}
                      </select>
                    )}

                    {preferences?.allowDarkMode && (
                      <button
                        type="button"
                        onClick={toggleTheme}
                        className="mobile-menu-pill"
                        style={{ height: "32px", gap: "6px" }}
                      >
                        <span>{isDark ? "☀️" : "🌙"}</span>
                        <span>{isDark ? t("theme.light") : t("theme.dark")}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Primary actions: Chat, Account, Cart */}
              <div className="mobile-menu-section">
                <div className="mobile-menu-section-title">{t("nav.account")}</div>
                <div className="mobile-menu-btn-row">
                  <button type="button" onClick={handleChat} className="mobile-menu-pill">
                    {t("nav.chatWithUs")}
                  </button>
                  {customer ? (
                    <Link href="/account" onClick={closeAll} className="mobile-menu-pill">
                      {t("nav.myAccount")}
                    </Link>
                  ) : (
                    <button type="button" onClick={handleAccount} className="mobile-menu-pill">
                      {t("nav.account")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCart}
                    className="mobile-menu-pill mobile-menu-accent"
                  >
                    {t("nav.cart")} ({cartQty})
                  </button>
                </div>
              </div>

              {/* Collections */}
              <div className="mobile-menu-section">
                <div className="mobile-menu-section-title">{t("nav.collections")}</div>
                <div className="mobile-menu-list">
                  {COLLECTION_NAMES.map((name, idx) => {
                    const active = activeCollectionIdx === idx;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => handleSelectCollection(idx)}
                        className={`mobile-menu-item ${active ? "active" : ""}`}
                      >
                        <span>{tLabel(name)}</span>
                        {active && <span aria-hidden="true">•</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Contact & Wholesale */}
              <div className="mobile-menu-section">
                <div className="mobile-menu-section-title">{t("nav.wholesale50")}</div>
                <div className="mobile-menu-btn-row">
                  <button type="button" onClick={handleChat} className="mobile-menu-pill">
                    {t("nav.contact")}
                  </button>
                  <button
                    type="button"
                    onClick={handleWholesale}
                    className="mobile-menu-pill mobile-menu-accent"
                  >
                    {t("nav.wholesale50")}
                  </button>
                </div>
              </div>

              {/* Policies & Help */}
              <div className="mobile-menu-section" style={{ borderBottom: "none", paddingBottom: 0 }}>
                <div className="mobile-menu-section-title">{t("nav.allPolicies")}</div>
                <div className="mobile-menu-btn-row">
                  <Link href="/reviews" onClick={closeAll} className="mobile-menu-pill mobile-menu-accent">
                    {t("nav.reviews")} (4.8 ★)
                  </Link>
                  <Link href="/faq" onClick={closeAll} className="mobile-menu-pill">
                    {t("nav.faq")}
                  </Link>
                  <Link href="/shipping-policy" onClick={closeAll} className="mobile-menu-pill">
                    {t("nav.shipping")}
                  </Link>
                  <Link href="/return-policy" onClick={closeAll} className="mobile-menu-pill">
                    {t("nav.returns")}
                  </Link>
                  <Link href="/privacy-policy" onClick={closeAll} className="mobile-menu-pill">
                    {t("nav.privacy")}
                  </Link>
                  <Link href="/become-a-partner" onClick={closeAll} className="mobile-menu-pill mobile-menu-accent">
                    {t("nav.becomePartner")}
                  </Link>
                </div>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        .mobile-hamburger {
          position: fixed;
          z-index: 115;
          width: 36px;
          height: 36px;
          border-radius: 10px;
          border: 1px solid var(--hbs-btn-border, #dcdcdc);
          background: var(--hbs-btn-bg, #ffffff);
          color: var(--hbs-btn-text, #222222);
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          display: none;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          transition: background 0.18s ease, color 0.18s ease, transform 0.15s ease;
        }
        .mobile-hamburger:hover {
          background: var(--hbs-btn-hover-bg, #3b2314);
          color: var(--hbs-btn-hover-text, #ffffff);
          border-color: var(--hbs-btn-hover-bg, #3b2314);
        }
        .mobile-hamburger-top {
          top: 13px;
          right: 14px;
        }
        .mobile-bottom-actions {
          position: fixed;
          bottom: 10px;
          left: 10px;
          z-index: 115;
          display: none;
          align-items: center;
          gap: 6px;
        }
        .mobile-icon-btn {
          position: relative;
          width: 36px;
          height: 36px;
          border-radius: 10px;
          border: 1px solid var(--hbs-btn-border, #dcdcdc);
          background: var(--hbs-btn-bg, #ffffff);
          color: var(--hbs-btn-text, #222222);
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          text-decoration: none;
          transition: background 0.18s ease, color 0.18s ease, transform 0.15s ease;
        }
        .mobile-icon-btn:hover {
          background: var(--hbs-btn-hover-bg, #3b2314);
          color: var(--hbs-btn-hover-text, #ffffff);
          border-color: var(--hbs-btn-hover-bg, #3b2314);
        }
        .mobile-icon-cart {
          background: var(--hbs-accent-bg, #3b2314);
          border-color: var(--hbs-accent-bg, #3b2314);
          color: var(--hbs-accent-text, #f8f3ed);
        }
        .mobile-icon-cart:hover {
          background: var(--hbs-btn-hover-bg, #2c1a0e);
          border-color: var(--hbs-btn-hover-bg, #2c1a0e);
          color: var(--hbs-btn-hover-text, #ffffff);
        }
        .mobile-cart-dot {
          position: absolute;
          top: -5px;
          right: -5px;
          min-width: 17px;
          height: 17px;
          padding: 0 4px;
          border-radius: 999px;
          background: ${isDark ? "#f5f5f4" : "#111111"};
          color: ${isDark ? "#111111" : "#ffffff"};
          font-size: 10px;
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 1.5px solid ${isDark ? "#0a0a0c" : "#ffffff"};
        }
        .mobile-account-dot {
          position: absolute;
          top: 5px;
          right: 5px;
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #16a34a;
          border: 1.5px solid #fff;
        }
        .mobile-menu-panel {
          width: min(330px, calc(100vw - 24px));
          max-height: calc(100vh - 110px);
          overflow-y: auto;
          background: ${isDark ? "rgba(20, 20, 26, 0.97)" : "rgba(255, 255, 255, 0.97)"};
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          border: ${isDark ? "1px solid rgba(255, 255, 255, 0.14)" : "1px solid rgba(0, 0, 0, 0.08)"};
          border-radius: 18px;
          box-shadow: ${isDark ? "0 18px 48px rgba(0, 0, 0, 0.55)" : "0 18px 48px rgba(0, 0, 0, 0.18)"};
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
          color: ${isDark ? "#f5f5f4" : "#111"};
        }
        .mobile-menu-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 13.5px;
          font-weight: 700;
          color: ${isDark ? "#f5f5f4" : "#111"};
          padding-bottom: 10px;
          border-bottom: ${isDark ? "1px solid rgba(255, 255, 255, 0.1)" : "1px solid rgba(0, 0, 0, 0.08)"};
        }
        .mobile-menu-close {
          width: 28px;
          height: 28px;
          border: none;
          border-radius: 50%;
          background: ${isDark ? "#27272f" : "#f2f2f2"};
          color: ${isDark ? "#f5f5f4" : "#111"};
          font-size: 18px;
          line-height: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .mobile-menu-section {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding-bottom: 12px;
          border-bottom: ${isDark ? "1px solid rgba(255, 255, 255, 0.08)" : "1px solid rgba(0, 0, 0, 0.06)"};
        }
        .mobile-menu-section-title {
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: ${isDark ? "#d6b89c" : "#666"};
        }
        .mobile-menu-select {
          height: 32px;
          padding: 0 10px;
          border-radius: 999px;
          border: 1px solid var(--hbs-btn-border, #dcdcdc);
          background: var(--hbs-btn-bg, #ffffff);
          color: var(--hbs-btn-text, #222222);
          font-size: 11.5px;
          font-weight: 600;
          outline: none;
          cursor: pointer;
        }
        .mobile-menu-btn-row {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }
        .mobile-menu-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          height: 32px;
          padding: 0 12px;
          border-radius: 999px;
          border: 1px solid var(--hbs-btn-border, #dcdcdc);
          background: var(--hbs-btn-bg, #ffffff);
          color: var(--hbs-btn-text, #222222);
          font-size: 11.5px;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
          white-space: nowrap;
        }
        .mobile-menu-pill:hover {
          background: var(--hbs-btn-hover-bg, #3b2314);
          color: var(--hbs-btn-hover-text, #ffffff);
          border-color: var(--hbs-btn-hover-bg, #3b2314);
        }
        .mobile-menu-accent {
          background: var(--hbs-accent-bg, #3b2314);
          border-color: var(--hbs-accent-bg, #3b2314);
          color: var(--hbs-accent-text, #f8f3ed);
        }
        .mobile-menu-list {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px;
        }
        .mobile-menu-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 8px 10px;
          border-radius: 10px;
          border: ${isDark ? "1px solid rgba(255, 255, 255, 0.1)" : "1px solid rgba(0, 0, 0, 0.08)"};
          background: ${isDark ? "#1e1e26" : "#f8f8f8"};
          color: ${isDark ? "#f5f5f4" : "#222"};
          font-size: 12px;
          font-weight: 500;
          cursor: pointer;
          text-align: left;
        }
        .mobile-menu-item.active {
          background: var(--hbs-accent-bg, #3b2314);
          color: var(--hbs-accent-text, #f8f3ed);
          border-color: var(--hbs-accent-bg, #3b2314);
          font-weight: 600;
        }
        @media (max-width: 1060px) {
          .mobile-hamburger-top {
            display: inline-flex;
          }
        }
        @media (max-width: 820px) {
          .mobile-bottom-actions {
            display: inline-flex;
          }
        }
        @media (max-width: 480px) {
          .mobile-bottom-actions {
            gap: 5px;
          }
          .mobile-icon-btn {
            width: 34px;
            height: 34px;
            border-radius: 9px;
          }
        }
        @media (min-width: 769px) {
          .mobile-hamburger-top {
            top: 17px;
          }
        }
      `}</style>
    </>
  );
}

function HamburgerIcon({ isOpen }) {
  if (isOpen) {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <line x1="6" y1="6" x2="18" y2="18" />
        <line x1="18" y1="6" x2="6" y2="18" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17" x2="20" y2="17" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}
