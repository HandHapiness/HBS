import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";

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
  { href: "/reviews", label: "Reviews" },
  { href: "/faq", label: "FAQ" },
  { href: "/shipping-policy", label: "Shipping Policy" },
  { href: "/return-policy", label: "Return Policy" },
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/become-a-partner", label: "Become a Partner" },
];

export default function PolicyLayout({ title, subtitle, lastUpdated, children }) {
  const router = useRouter();

  return (
    <>
      <Head>
        <title>{`${title} - HandmadeBestSeller`}</title>
        <meta name="description" content={subtitle} />
      </Head>

      <div
        style={{
          minHeight: "100vh",
          background: "linear-gradient(180deg, #fafafa 0%, #f1f0ee 100%)",
          color: "#1a1a1a",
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
            background: "rgba(250, 250, 250, 0.85)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            borderBottom: "1px solid rgba(0, 0, 0, 0.07)",
          }}
        >
          <div
            style={{
              maxWidth: "960px",
              margin: "0 auto",
              padding: "16px 24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "16px",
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
                color: "#000",
              }}
            >
              <div
                style={{
                  width: "38px",
                  height: "38px",
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: "1px solid rgba(0,0,0,0.1)",
                  background: "#3b2314",
                  flexShrink: 0,
                }}
              >
                <img
                  src="/logo.jpg"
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
                    color: "#777",
                    textTransform: "uppercase",
                  }}
                >
                  Est. 2018 · UK &amp; Morocco
                </span>
              </div>
            </Link>

            <nav
              style={{
                display: "flex",
                alignItems: "center",
                gap: "16px",
                flexWrap: "wrap",
                fontSize: "12.5px",
              }}
            >
              <Link href="/" style={{ color: "#555", textDecoration: "none", fontWeight: "500" }}>
                ← Back to Shop
              </Link>
              {POLICY_LINKS.map((link) => {
                const active = router.pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    style={{
                      color: active ? "#000" : "#666",
                      fontWeight: active ? "700" : "400",
                      textDecoration: "none",
                      borderBottom: active ? "2px solid #3b2314" : "2px solid transparent",
                      paddingBottom: "2px",
                    }}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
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
                color: "#111",
              }}
            >
              {title}
            </h1>
            <p style={{ fontSize: "15px", lineHeight: "1.6", color: "#555", margin: "0 0 10px" }}>
              {subtitle}
            </p>
            <div style={{ fontSize: "12px", color: "#888" }}>
              Last updated: {lastUpdated}
            </div>
          </div>

          {/* Brand Snapshot Card */}
          <div
            style={{
              background: "#fff",
              border: "1px solid rgba(0, 0, 0, 0.08)",
              borderRadius: "18px",
              padding: "20px 24px",
              marginBottom: "32px",
              boxShadow: "0 6px 24px rgba(0, 0, 0, 0.04)",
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
              <InfoItem label="Established" value="2018" />
              <InfoItem label="Based in" value="United Kingdom" />
              <InfoItem label="Ships from" value="Morocco" />
              <InfoItem label="Retail Minimum" value="No minimum (1 unit)" />
              <InfoItem label="Wholesale Minimum" value="$100 (50% off)" />
              <InfoItem label="Fulfillment Time" value="1–3 business days" />
              <InfoItem label="Handling Time" value="3–5 days (10–15d if >20 units)" />
              <InfoItem label="Featured in" value="Etsy" />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {BRAND_VALUES.map((val) => (
                <span
                  key={val}
                  style={{
                    fontSize: "11px",
                    fontWeight: "500",
                    color: "#3b2314",
                    background: "#f4efe9",
                    border: "1px solid #e5dbd0",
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
            style={{
              background: "#fff",
              border: "1px solid rgba(0, 0, 0, 0.08)",
              borderRadius: "20px",
              padding: "clamp(24px, 4vw, 44px)",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.04)",
              lineHeight: "1.75",
              fontSize: "14.5px",
              color: "#333",
            }}
          >
            {children}
          </article>
        </main>

        {/* Footer */}
        <footer
          style={{
            borderTop: "1px solid rgba(0,0,0,0.08)",
            background: "#fff",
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
              color: "#666",
            }}
          >
            <div>
              © 2026 <strong>HandmadeBestSeller</strong> · Handcrafted in Marrakech, Morocco ·{" "}
              <a
                href="mailto:contact@handmadebestseller.com"
                style={{ color: "#3b2314", textDecoration: "underline" }}
              >
                contact@handmadebestseller.com
              </a>
            </div>
            <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
              <a
                href="https://instagram.com/handmadebestseller"
                target="_blank"
                rel="noreferrer"
                style={{ color: "#555", textDecoration: "none" }}
              >
                Instagram @handmadebestseller
              </a>
              {POLICY_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  style={{ color: "#555", textDecoration: "none" }}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}

function InfoItem({ label, value }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
      <span style={{ fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.06em", color: "#888" }}>
        {label}
      </span>
      <span style={{ fontWeight: "600", color: "#111" }}>{value}</span>
    </div>
  );
}

export function PolicySection({ heading, children }) {
  return (
    <section style={{ marginBottom: "28px" }}>
      <h2
        style={{
          fontSize: "18px",
          fontWeight: "700",
          color: "#111",
          margin: "0 0 10px",
          paddingBottom: "8px",
          borderBottom: "1px solid rgba(0, 0, 0, 0.06)",
        }}
      >
        {heading}
      </h2>
      {children}
    </section>
  );
}
