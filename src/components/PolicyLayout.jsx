import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useStorefront } from "@/context/StorefrontContext";

const BRAND_VALUES = [
  "Black Owned",
  "Eco-friendly",
  "Not on Amazon",
  "Women owned",
  "Organic",
  "Gives back",
  "Handmade",
];

const POLICY_LINKS = [
  { href: "/reviews", key: "nav.reviews", fallback: "Reviews" },
  { href: "/faq", key: "nav.faq", fallback: "FAQ" },
  { href: "/shipping-policy", key: "nav.shipping", fallback: "Shipping Policy" },
  { href: "/return-policy", key: "nav.returns", fallback: "Return Policy" },
  { href: "/privacy-policy", key: "nav.privacy", fallback: "Privacy Policy" },
  { href: "/become-a-partner", key: "nav.becomePartner", fallback: "Become a Partner" },
];

export default function PolicyLayout({ title, subtitle, lastUpdated, children }) {
  const router = useRouter();
  const {
    t,
    formatUsd,
    language,
    setLanguage,
    enabledLanguages,
    allowLanguageSwitch,
    currency,
    setCurrency,
    enabledCurrencies,
    allowCurrencySwitch,
    isDark,
    toggleTheme,
    allowDarkMode,
    activeLogoUrl,
  } = useStorefront();

  const pillSelectStyle = {
    height: "28px",
    padding: "0 8px",
    borderRadius: "999px",
    border: isDark ? "1px solid rgba(255,255,255,0.16)" : "1px solid rgba(0,0,0,0.14)",
    background: isDark ? "#1e1e26" : "#fff",
    color: isDark ? "#f5f5f4" : "#111",
    fontSize: "11.5px",
    fontWeight: "600",
    cursor: "pointer",
    outline: "none",
  };

  return (
    <>
      <Head>
        <title>{`${title} - HandmadeBestSeller`}</title>
        <meta name="description" content={subtitle} />
      </Head>

      <div
        className={`hbs-policy-root ${isDark ? "dark" : ""}`}
        style={{
          minHeight: "100vh",
          background: isDark
            ? "linear-gradient(180deg, #0a0a0c 0%, #111116 100%)"
            : "linear-gradient(180deg, #fafafa 0%, #f1f0ee 100%)",
          color: isDark ? "#f5f5f4" : "#1a1a1a",
          fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Top Nav */}
        <header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 30,
            background: isDark ? "rgba(16, 16, 20, 0.88)" : "rgba(250, 250, 250, 0.85)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            borderBottom: isDark ? "1px solid rgba(255, 255, 255, 0.08)" : "1px solid rgba(0, 0, 0, 0.07)",
          }}
        >
          <div
            style={{
              maxWidth: "960px",
              margin: "0 auto",
              padding: "14px 24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "14px",
              flexWrap: "wrap",
            }}
          >
            <Link
              href="/"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                textDecoration: "none",
                color: isDark ? "#f5f5f4" : "#000",
              }}
            >
              <div
                style={{
                  width: "38px",
                  height: "38px",
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: isDark ? "1px solid rgba(214,184,156,0.28)" : "1px solid rgba(0,0,0,0.1)",
                  background: "#3b2314",
                  flexShrink: 0,
                }}
              >
                <img
                  src={activeLogoUrl || "/logo.jpg"}
                  alt="HandmadeBestSeller logo"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                    transform: "scale(1.14)",
                  }}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span
                  style={{
                    fontSize: "14px",
                    fontWeight: "700",
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                  }}
                >
                  Handmade<span style={{ fontWeight: "300" }}>BestSeller</span>
                </span>
                <span
                  style={{
                    fontSize: "9px",
                    letterSpacing: "0.16em",
                    color: isDark ? "#a1a1aa" : "#777",
                    textTransform: "uppercase",
                  }}
                >
                  Est. 2018 · UK &amp; Morocco
                </span>
              </div>
            </Link>

            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <nav
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "14px",
                  flexWrap: "wrap",
                  fontSize: "12.5px",
                }}
              >
                <Link href="/" style={{ color: isDark ? "#d6b89c" : "#555", textDecoration: "none", fontWeight: "600" }}>
                  ← {t("nav.home")}
                </Link>
                {POLICY_LINKS.map((link) => {
                  const active = router.pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      style={{
                        color: active ? (isDark ? "#f5f5f4" : "#000") : (isDark ? "#a1a1aa" : "#666"),
                        fontWeight: active ? "700" : "400",
                        textDecoration: "none",
                        borderBottom: active ? `2px solid ${isDark ? "#d6b89c" : "#3b2314"}` : "2px solid transparent",
                        paddingBottom: "2px",
                      }}
                    >
                      {t(link.key) || link.fallback}
                    </Link>
                  );
                })}
              </nav>

              {/* Language / Currency / Theme Switchers */}
              {(allowLanguageSwitch || allowCurrencySwitch || allowDarkMode) && (
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  {allowLanguageSwitch && (
                    <select
                      aria-label={t("prefs.language")}
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      style={pillSelectStyle}
                    >
                      {(enabledLanguages || ["en", "fr", "ar", "es", "de"]).map((code) => (
                        <option key={code} value={code}>
                          {code.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  )}
                  {allowCurrencySwitch && (
                    <select
                      aria-label={t("prefs.currency")}
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      style={pillSelectStyle}
                    >
                      {(enabledCurrencies || ["USD", "EUR", "GBP", "AED"]).map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  )}
                  {allowDarkMode && (
                    <button
                      type="button"
                      onClick={toggleTheme}
                      aria-label={isDark ? t("theme.toggleToLight") : t("theme.toggleToDark")}
                      title={isDark ? t("theme.toggleToLight") : t("theme.toggleToDark")}
                      style={{
                        ...pillSelectStyle,
                        width: "28px",
                        padding: 0,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {isDark ? "☀" : "☾"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main
          style={{
            flex: 1,
            width: "100%",
            maxWidth: "960px",
            margin: "0 auto",
            padding: "48px 24px 72px",
            boxSizing: "border-box",
          }}
        >
          {/* Page Title */}
          <div style={{ marginBottom: "28px" }}>
            <h1
              style={{
                fontSize: "clamp(28px, 4vw, 40px)",
                fontWeight: "700",
                letterSpacing: "-0.02em",
                margin: "0 0 10px",
                color: isDark ? "#f5f5f4" : "#111",
              }}
            >
              {title}
            </h1>
            <p style={{ fontSize: "15px", lineHeight: "1.6", color: isDark ? "#a1a1aa" : "#555", margin: "0 0 10px" }}>
              {subtitle}
            </p>
            <div style={{ fontSize: "12px", color: isDark ? "#71717a" : "#888" }}>
              Last updated: {lastUpdated}
            </div>
          </div>

          {/* Brand Snapshot Card */}
          <div
            style={{
              background: isDark ? "#141418" : "#fff",
              border: isDark ? "1px solid rgba(255, 255, 255, 0.08)" : "1px solid rgba(0, 0, 0, 0.08)",
              borderRadius: "18px",
              padding: "20px 24px",
              marginBottom: "32px",
              boxShadow: isDark ? "0 6px 24px rgba(0, 0, 0, 0.35)" : "0 6px 24px rgba(0, 0, 0, 0.04)",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                gap: "12px",
                fontSize: "12.5px",
              }}
            >
              <InfoItem label="Established" value="2018" isDark={isDark} />
              <InfoItem label="Based in" value="United Kingdom" isDark={isDark} />
              <InfoItem label="Ships from" value="Morocco" isDark={isDark} />
              <InfoItem label="Retail Minimum" value="No minimum (1 unit)" isDark={isDark} />
              <InfoItem label="Wholesale Minimum" value={`${formatUsd(100)} (50% off)`} isDark={isDark} />
              <InfoItem label="Fulfillment Time" value="1–3 business days" isDark={isDark} />
              <InfoItem label="Handling Time" value="3–5 days (10–15d if >20 units)" isDark={isDark} />
              <InfoItem label="Featured in" value="Etsy" isDark={isDark} />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {BRAND_VALUES.map((val) => (
                <span
                  key={val}
                  style={{
                    fontSize: "11px",
                    fontWeight: "500",
                    color: isDark ? "#e9d5c0" : "#3b2314",
                    background: isDark ? "rgba(59, 35, 20, 0.42)" : "#f4efe9",
                    border: isDark ? "1px solid rgba(214, 184, 156, 0.28)" : "1px solid #e5dbd0",
                    borderRadius: "6px",
                    padding: "4px 9px",
                  }}
                >
                  {val}
                </span>
              ))}
            </div>
          </div>

          {/* Policy Body */}
          <article
            className="hbs-policy-article"
            style={{
              background: isDark ? "#141418" : "#fff",
              border: isDark ? "1px solid rgba(255, 255, 255, 0.08)" : "1px solid rgba(0, 0, 0, 0.08)",
              borderRadius: "20px",
              padding: "clamp(24px, 4vw, 44px)",
              boxShadow: isDark ? "0 8px 32px rgba(0, 0, 0, 0.35)" : "0 8px 32px rgba(0, 0, 0, 0.04)",
              lineHeight: "1.75",
              fontSize: "14.5px",
              color: isDark ? "#d4d4d8" : "#333",
            }}
          >
            {children}
          </article>
        </main>

        {/* Footer */}
        <footer
          style={{
            borderTop: isDark ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(0,0,0,0.08)",
            background: isDark ? "#121216" : "#fff",
          }}
        >
          <div
            style={{
              maxWidth: "960px",
              margin: "0 auto",
              padding: "24px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              fontSize: "12.5px",
              color: isDark ? "#a1a1aa" : "#666",
            }}
          >
            <div>
              © 2026 <strong style={{ color: isDark ? "#f5f5f4" : "#111" }}>HandmadeBestSeller</strong> · Handcrafted in Marrakech, Morocco ·{" "}
              <a
                href="mailto:contact@handmadebestseller.com"
                style={{ color: isDark ? "#d6b89c" : "#3b2314", textDecoration: "underline" }}
              >
                contact@handmadebestseller.com
              </a>
            </div>
            <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
              <a
                href="https://instagram.com/handmadebestseller"
                target="_blank"
                rel="noreferrer"
                style={{ color: isDark ? "#a1a1aa" : "#555", textDecoration: "none" }}
              >
                Instagram @handmadebestseller
              </a>
              {POLICY_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  style={{ color: isDark ? "#a1a1aa" : "#555", textDecoration: "none" }}
                >
                  {t(link.key) || link.fallback}
                </Link>
              ))}
            </div>
          </div>
        </footer>

        <style>{`
          .hbs-policy-root.dark .hbs-policy-article strong {
            color: #f5f5f4;
          }
          .hbs-policy-root.dark .hbs-policy-article a {
            color: #d6b89c !important;
          }
        `}</style>
      </div>
    </>
  );
}

function InfoItem({ label, value, isDark }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
      <span style={{ fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.06em", color: isDark ? "#a1a1aa" : "#888" }}>
        {label}
      </span>
      <span style={{ fontWeight: "600", color: isDark ? "#f5f5f4" : "#111" }}>{value}</span>
    </div>
  );
}

export function PolicySection({ heading, children }) {
  const { isDark } = useStorefront();
  return (
    <section style={{ marginBottom: "28px" }}>
      <h2
        style={{
          fontSize: "18px",
          fontWeight: "700",
          color: isDark ? "#f5f5f4" : "#111",
          margin: "0 0 10px",
          paddingBottom: "8px",
          borderBottom: isDark ? "1px solid rgba(255, 255, 255, 0.08)" : "1px solid rgba(0, 0, 0, 0.06)",
        }}
      >
        {heading}
      </h2>
      {children}
    </section>
  );
}

