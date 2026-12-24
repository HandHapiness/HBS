import React, { useState, useEffect } from "react";
import Link from "next/link";
import { DEFAULT_LAYOUT, parseSlot } from "@/lib/layoutConfig";
import { useStorefront } from "@/context/StorefrontContext";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";

let cachedReviewSummary = null;

export default function Header({ layout = DEFAULT_LAYOUT, logoUrl: propLogoUrl }) {
  const [cmsLogoUrl, setCmsLogoUrl] = useState("/logo.jpg");
  const [reviewSummary, setReviewSummary] = useState(
    cachedReviewSummary || { average: 4.8, total: 180 }
  );

  const {
    isDark,
    toggleTheme,
    language,
    setLanguage,
    currency,
    setCurrency,
    preferences,
    activeLogoUrl,
    t,
  } = useStorefront();

  useEffect(() => {
    if (!propLogoUrl) {
      fetch("/api/admin/content")
        .then((res) => res.json())
        .then((data) => {
          if (data?.header?.logoUrl) {
            setCmsLogoUrl(data.header.logoUrl);
          }
        })
        .catch((err) => console.error("CMS read error:", err));
    }

    if (!cachedReviewSummary) {
      fetch("/api/reviews?summary=1")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.summary && data.summary.total > 0) {
            cachedReviewSummary = data.summary;
            setReviewSummary(data.summary);
          }
        })
        .catch(() => {});
    }
  }, [propLogoUrl]);

  const logoUrl = activeLogoUrl(propLogoUrl || cmsLogoUrl || "/logo.jpg");
  const logoSlot = parseSlot(layout?.logo, "top-left");
  const brandSlot = parseSlot(layout?.brand, "top-center");
  const policiesSlot = parseSlot(layout?.policies, "top-right");

  const avgText = Number(reviewSummary?.average || 4.8).toFixed(1);
  const enabledLangs = SUPPORTED_LANGUAGES.filter((l) =>
    (preferences?.enabledLanguages || ["en", "fr", "ar", "es", "de"]).includes(l.code)
  );
  const enabledCurrencies = SUPPORTED_CURRENCIES.filter((c) =>
    (preferences?.enabledCurrencies || ["USD", "EUR", "GBP", "AED"]).includes(c.code)
  );

  return (
    <>
      {/* Frosted top bar backdrop */}
      <header
        className="site-header"
        aria-hidden="true"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          height: "70px",
          zIndex: 80,
          pointerEvents: "none",
          background: isDark ? "rgba(12, 12, 16, 0.9)" : "rgba(240, 240, 240, 0.9)",
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
          borderBottom: isDark
            ? "1px solid rgba(255, 255, 255, 0.08)"
            : "1px solid rgba(0, 0, 0, 0.06)",
          transition: "background 0.25s ease, border-color 0.25s ease",
        }}
      />

      {/* Slot 1: Logo emblem + Since 2018 & 4.8 Rating trust badge (without review count) */}
      {!logoSlot.hidden && (
        <div className={`hbs-slot hbs-slot-${logoSlot.slot} header-logo-slot`}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <Link
              href="/"
              aria-label="HandmadeBestSeller Home"
              style={{
                width: "42px",
                height: "42px",
                borderRadius: "50%",
                overflow: "hidden",
                flexShrink: 0,
                boxShadow: isDark
                  ? "0 4px 14px rgba(0, 0, 0, 0.45)"
                  : "0 4px 14px rgba(0, 0, 0, 0.16)",
                border: isDark
                  ? "1px solid rgba(214, 184, 156, 0.32)"
                  : "1px solid rgba(59, 35, 20, 0.16)",
                background: "#3b2314",
                display: "block",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl}
                alt="Handmade Best Seller logo"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                  transform: "scale(1.14)",
                }}
              />
            </Link>

            <Link
              href="/reviews"
              className="header-trust-badge"
              aria-label={`${t("header.since", { year: 2018 })}, ${t("header.verifiedRating", { rating: avgText })}`}
            >
              <span className="trust-since">{t("header.since", { year: 2018 })}</span>
              <span className="trust-rating">
                <span className="trust-star" aria-hidden="true">★</span>
                <strong>{avgText}</strong>
              </span>
            </Link>
          </div>
        </div>
      )}

      {/* Slot 2: Brand Wordmark matching the embossed serif font inside the logo */}
      {!brandSlot.hidden && (
        <div
          className={`hbs-slot hbs-slot-${brandSlot.slot} header-brand-slot`}
          style={{ pointerEvents: "none" }}
        >
          <span className="brand-diamond" aria-hidden="true">✦</span>
          <span className="brand-wordmark">Handmade Best Seller</span>
          <span className="brand-diamond" aria-hidden="true">✦</span>
        </div>
      )}

      {/* Slot 3: Policies + Compact Language, Currency & Dark Mode Controls */}
      {!policiesSlot.hidden && (
        <nav
          className={`hbs-slot hbs-slot-${policiesSlot.slot} header-policy-nav`}
          aria-label="Policies and Storefront Preferences"
        >
          <Link href="/shipping-policy" className="policy-pill-btn">
            {t("nav.shipping")}
          </Link>
          <Link href="/return-policy" className="policy-pill-btn">
            {t("nav.returns")}
          </Link>
          <Link href="/privacy-policy" className="policy-pill-btn">
            {t("nav.privacy")}
          </Link>
          <Link href="/become-a-partner" className="policy-pill-btn">
            {t("nav.becomePartner")}
          </Link>
          <Link href="/faq" className="policy-pill-btn">
            {t("nav.faq")}
          </Link>

          {preferences?.allowLanguageSwitch && enabledLangs.length > 1 && (
            <select
              aria-label={t("prefs.language")}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="policy-pill-select"
            >
              {enabledLangs.map((langObj) => (
                <option key={langObj.code} value={langObj.code}>
                  {langObj.short}
                </option>
              ))}
            </select>
          )}

          {preferences?.allowCurrencySwitch && enabledCurrencies.length > 1 && (
            <select
              aria-label={t("prefs.currency")}
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="policy-pill-select"
            >
              {enabledCurrencies.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.code}
                </option>
              ))}
            </select>
          )}

          {preferences?.allowDarkMode && (
            <button
              type="button"
              onClick={toggleTheme}
              className="policy-pill-btn policy-theme-btn"
              aria-label={isDark ? t("theme.toggleToLight") : t("theme.toggleToDark")}
              title={isDark ? t("theme.toggleToLight") : t("theme.toggleToDark")}
            >
              {isDark ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2" />
                  <path d="M12 20v2" />
                  <path d="m4.93 4.93 1.41 1.41" />
                  <path d="m17.66 17.66 1.41 1.41" />
                  <path d="M2 12h2" />
                  <path d="M20 12h2" />
                  <path d="m6.34 17.66-1.41 1.41" />
                  <path d="m19.07 4.93-1.41 1.41" />
                </svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              )}
            </button>
          )}
        </nav>
      )}

      <style>{`
        .header-trust-badge {
          display: inline-flex;
          flex-direction: column;
          justify-content: center;
          line-height: 1.15;
          text-decoration: none;
          padding: 4px 10px;
          border-radius: 10px;
          background: ${isDark ? "rgba(24, 24, 30, 0.9)" : "rgba(255, 255, 255, 0.85)"};
          border: ${isDark ? "1px solid rgba(214, 184, 156, 0.22)" : "1px solid rgba(59, 35, 20, 0.14)"};
          color: ${isDark ? "#f5f5f4" : "#2c1a0e"};
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
          transition: transform 0.15s ease, background 0.18s ease;
          white-space: nowrap;
        }
        .header-trust-badge:hover {
          background: ${isDark ? "rgba(34, 34, 42, 0.98)" : "#ffffff"};
          transform: translateY(-1px);
        }
        .trust-since {
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: ${isDark ? "#d6b89c" : "#6b5344"};
        }
        .trust-rating {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          font-size: 11px;
          color: ${isDark ? "#f5f5f4" : "#2c1a0e"};
        }
        .trust-star {
          color: ${isDark ? "#f59e0b" : "#d97706"};
          font-size: 11.5px;
          line-height: 1;
        }
        .header-brand-slot {
          display: flex;
          align-items: center;
          gap: 12px;
          white-space: nowrap;
          font-family: 'Cinzel', Georgia, 'Times New Roman', serif;
        }
        .brand-wordmark {
          font-size: clamp(13px, 1.45vw, 19px);
          font-weight: 600;
          letter-spacing: 0.22em;
          color: ${isDark ? "#f5f5f4" : "#2c1a0e"};
          text-transform: uppercase;
          line-height: 1;
        }
        .brand-diamond {
          font-size: 10px;
          color: ${isDark ? "#d6b89c" : "#8a6c56"};
          line-height: 1;
        }
        .header-policy-nav {
          display: flex;
          align-items: center;
          gap: 5px;
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
        }
        .policy-pill-btn,
        .policy-pill-select {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          height: 30px;
          padding: 0 10px;
          border-radius: 999px;
          background: var(--hbs-btn-bg, rgba(255, 255, 255, 0.92));
          border: 1px solid var(--hbs-btn-border, rgba(0, 0, 0, 0.14));
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
          color: var(--hbs-btn-text, #222222);
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.02em;
          text-decoration: none;
          cursor: pointer;
          transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease, transform 0.15s ease;
          white-space: nowrap;
        }
        .policy-pill-select {
          padding: 0 8px;
          outline: none;
          appearance: auto;
        }
        .policy-pill-select option {
          background: ${isDark ? "#18181f" : "#ffffff"};
          color: ${isDark ? "#f5f5f4" : "#111111"};
        }
        .policy-theme-btn {
          width: 30px;
          padding: 0;
        }
        .policy-pill-btn:hover,
        .policy-pill-select:hover {
          background: var(--hbs-btn-hover-bg, #3b2314);
          border-color: var(--hbs-btn-hover-bg, #3b2314);
          color: var(--hbs-btn-hover-text, #ffffff);
          transform: translateY(-1px);
        }
        @media (max-width: 1280px) {
          .brand-wordmark {
            font-size: 14px;
            letter-spacing: 0.14em;
          }
          .policy-pill-btn {
            padding: 0 8px;
            font-size: 10.5px;
          }
        }
        @media (max-width: 1060px) {
          .header-policy-nav {
            display: none !important;
          }
          .header-trust-badge {
            display: none;
          }
        }
        @media (max-width: 768px) {
          .site-header {
            height: 62px !important;
          }
          .header-brand-slot {
            gap: 8px;
          }
          .brand-wordmark {
            font-size: 12px;
            letter-spacing: 0.12em;
          }
          .brand-diamond {
            font-size: 8px;
          }
        }
      `}</style>
    </>
  );
}
