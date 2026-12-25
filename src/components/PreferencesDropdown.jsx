import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useStorefront } from "@/context/StorefrontContext";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";

function SunIcon({ size = 12 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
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
  );
}

function MoonIcon({ size = 12 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

/**
 * Compact header trigger that groups Language (EN/FR/AR/ES/DE),
 * Currency (USD/EUR/GBP/AED), and Dark Mode vertically inside one popover.
 */
export default function PreferencesDropdown({ compact = true }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const {
    isDark,
    toggleTheme,
    language,
    setLanguage,
    currency,
    setCurrency,
    preferences,
    isRtl,
    t,
  } = useStorefront();

  const enabledLangs = SUPPORTED_LANGUAGES.filter((l) =>
    (preferences?.enabledLanguages || ["en", "fr", "ar", "es", "de"]).includes(l.code)
  );
  const enabledCurrencies = SUPPORTED_CURRENCIES.filter((c) =>
    (preferences?.enabledCurrencies || ["USD", "EUR", "GBP", "AED"]).includes(c.code)
  );

  const showLang = Boolean(preferences?.allowLanguageSwitch && enabledLangs.length > 1);
  const showCurr = Boolean(preferences?.allowCurrencySwitch && enabledCurrencies.length > 1);
  const showTheme = Boolean(preferences?.allowDarkMode);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!showLang && !showCurr && !showTheme) {
    return null;
  }

  const currentLangObj = enabledLangs.find((l) => l.code === language) || enabledLangs[0];
  const langLabel = currentLangObj?.short || String(language || "EN").toUpperCase();

  return (
    <div
      ref={rootRef}
      className="hbs-prefs-wrap"
      style={{ position: "relative", display: "inline-flex", alignItems: "center" }}
    >
      <button
        type="button"
        onClick={() => setOpen((cur) => !cur)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`${t("prefs.language")} · ${t("prefs.currency")} · ${t("prefs.appearance")}`}
        className={`hbs-prefs-trigger ${open ? "is-open" : ""} ${compact ? "is-compact" : ""}`}
      >
        <span className="hbs-prefs-stack-summary">
          {showLang && <span className="hbs-prefs-mini-top">{langLabel}</span>}
          {showCurr && <span className="hbs-prefs-mini-bottom">{currency}</span>}
        </span>
        {showTheme && (
          <span className="hbs-prefs-theme-dot" aria-hidden="true">
            {isDark ? <SunIcon size={11} /> : <MoonIcon size={11} />}
          </span>
        )}
        <svg
          width="9"
          height="9"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="hbs-prefs-chevron"
          style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)" }}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            role="menu"
            className="hbs-prefs-popover"
            style={{
              right: isRtl ? "auto" : 0,
              left: isRtl ? 0 : "auto",
            }}
          >
            {showLang && (
              <div className="hbs-prefs-group">
                <span className="hbs-prefs-label">{t("prefs.language")}</span>
                <div className="hbs-prefs-grid">
                  {enabledLangs.map((langObj) => {
                    const active = language === langObj.code;
                    return (
                      <button
                        key={langObj.code}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => setLanguage(langObj.code)}
                        className={`hbs-prefs-option ${active ? "is-active" : ""}`}
                        title={langObj.nativeName}
                      >
                        {langObj.short}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {showCurr && (
              <div className="hbs-prefs-group">
                <span className="hbs-prefs-label">{t("prefs.currency")}</span>
                <div className="hbs-prefs-grid">
                  {enabledCurrencies.map((cur) => {
                    const active = currency === cur.code;
                    return (
                      <button
                        key={cur.code}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => setCurrency(cur.code)}
                        className={`hbs-prefs-option ${active ? "is-active" : ""}`}
                      >
                        {cur.code}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {showTheme && (
              <div className="hbs-prefs-group hbs-prefs-group-last">
                <span className="hbs-prefs-label">{t("prefs.appearance")}</span>
                <button
                  type="button"
                  role="menuitem"
                  onClick={toggleTheme}
                  className="hbs-prefs-theme-row"
                  aria-label={isDark ? t("theme.toggleToLight") : t("theme.toggleToDark")}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
                    {isDark ? <SunIcon size={13} /> : <MoonIcon size={13} />}
                    <span>{isDark ? t("theme.light") : t("theme.dark")}</span>
                  </span>
                  <span className={`hbs-prefs-switch ${isDark ? "is-on" : ""}`} aria-hidden="true">
                    <span className="hbs-prefs-switch-thumb" />
                  </span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        .hbs-prefs-trigger {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          height: 30px;
          padding: 0 8px 0 9px;
          border-radius: 999px;
          background: var(--hbs-btn-bg, rgba(255, 255, 255, 0.92));
          border: 1px solid var(--hbs-btn-border, rgba(0, 0, 0, 0.14));
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
          color: var(--hbs-btn-text, #222222);
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease, transform 0.14s ease;
        }
        .hbs-prefs-trigger.is-compact {
          height: 28px;
          padding: 0 7px 0 8px;
          gap: 4px;
        }
        .hbs-prefs-trigger:hover,
        .hbs-prefs-trigger.is-open {
          background: var(--hbs-btn-hover-bg, #3b2314);
          border-color: var(--hbs-btn-hover-bg, #3b2314);
          color: var(--hbs-btn-hover-text, #ffffff);
        }
        .hbs-prefs-stack-summary {
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          line-height: 1;
          gap: 1.5px;
        }
        .hbs-prefs-mini-top {
          font-size: 8.5px;
          font-weight: 800;
          letter-spacing: 0.05em;
          opacity: 0.95;
        }
        .hbs-prefs-mini-bottom {
          font-size: 7.5px;
          font-weight: 700;
          letter-spacing: 0.04em;
          opacity: 0.72;
        }
        .hbs-prefs-theme-dot {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          opacity: 0.88;
        }
        .hbs-prefs-chevron {
          opacity: 0.65;
          transition: transform 0.18s ease;
        }
        .hbs-prefs-popover {
          position: absolute;
          top: calc(100% + 8px);
          z-index: 260;
          width: 218px;
          padding: 12px;
          border-radius: 14px;
          background: ${isDark ? "rgba(18, 18, 24, 0.97)" : "rgba(255, 255, 255, 0.98)"};
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: ${isDark ? "1px solid rgba(214, 184, 156, 0.22)" : "1px solid rgba(59, 35, 20, 0.14)"};
          box-shadow: ${isDark ? "0 16px 38px rgba(0, 0, 0, 0.56)" : "0 16px 38px rgba(0, 0, 0, 0.15)"};
          display: flex;
          flex-direction: column;
          gap: 10px;
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
          color: ${isDark ? "#f5f5f4" : "#1f140d"};
        }
        .hbs-prefs-group {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding-bottom: 10px;
          border-bottom: ${isDark ? "1px solid rgba(255, 255, 255, 0.08)" : "1px solid rgba(0, 0, 0, 0.07)"};
        }
        .hbs-prefs-group-last {
          padding-bottom: 0;
          border-bottom: none;
        }
        .hbs-prefs-label {
          font-size: 9.5px;
          font-weight: 700;
          letter-spacing: 0.09em;
          text-transform: uppercase;
          color: ${isDark ? "#d6b89c" : "#6b5344"};
        }
        .hbs-prefs-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
        }
        .hbs-prefs-option {
          flex: 1 0 auto;
          min-width: 36px;
          height: 26px;
          padding: 0 7px;
          border-radius: 7px;
          border: ${isDark ? "1px solid rgba(255, 255, 255, 0.12)" : "1px solid rgba(0, 0, 0, 0.1)"};
          background: ${isDark ? "#25252e" : "#f5f4f2"};
          color: ${isDark ? "#e7e5e4" : "#2c1a0e"};
          font-size: 10.5px;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
        }
        .hbs-prefs-option:hover {
          border-color: ${isDark ? "rgba(214, 184, 156, 0.5)" : "rgba(59, 35, 20, 0.4)"};
        }
        .hbs-prefs-option.is-active {
          background: var(--hbs-accent-bg, #3b2314);
          border-color: var(--hbs-accent-bg, #3b2314);
          color: var(--hbs-accent-text, #f8f3ed);
        }
        .hbs-prefs-theme-row {
          width: 100%;
          height: 32px;
          padding: 0 9px;
          border-radius: 9px;
          border: ${isDark ? "1px solid rgba(255, 255, 255, 0.12)" : "1px solid rgba(0, 0, 0, 0.1)"};
          background: ${isDark ? "#25252e" : "#f5f4f2"};
          color: ${isDark ? "#f5f5f4" : "#2c1a0e"};
          font-size: 11.5px;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: space-between;
          cursor: pointer;
          transition: background 0.14s ease, border-color 0.14s ease;
        }
        .hbs-prefs-theme-row:hover {
          border-color: ${isDark ? "rgba(214, 184, 156, 0.5)" : "rgba(59, 35, 20, 0.36)"};
        }
        .hbs-prefs-switch {
          position: relative;
          width: 30px;
          height: 17px;
          border-radius: 999px;
          background: ${isDark ? "var(--hbs-accent-bg, #3b2314)" : "#d4d0cb"};
          transition: background 0.18s ease;
          flex-shrink: 0;
        }
        .hbs-prefs-switch.is-on {
          background: #d6b89c;
        }
        .hbs-prefs-switch-thumb {
          position: absolute;
          top: 2px;
          left: 2px;
          width: 13px;
          height: 13px;
          border-radius: 50%;
          background: ${isDark ? "#1a120d" : "#ffffff"};
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
          transition: transform 0.18s ease;
        }
        .hbs-prefs-switch.is-on .hbs-prefs-switch-thumb {
          transform: translateX(13px);
        }
      `}</style>
    </div>
  );
}
