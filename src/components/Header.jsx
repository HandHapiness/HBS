import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Cinzel } from "next/font/google";
import { DEFAULT_LAYOUT, parseSlot } from "@/lib/layoutConfig";

// Engraved Roman serif font matching the embossed typography inside /public/logo.jpg
const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

export default function Header({ layout = DEFAULT_LAYOUT, logoUrl: propLogoUrl }) {
  const [cmsLogoUrl, setCmsLogoUrl] = useState("/logo.jpg");

  useEffect(() => {
    if (propLogoUrl) return;
    fetch("/api/admin/content")
      .then((res) => res.json())
      .then((data) => {
        if (data?.header?.logoUrl) {
          setCmsLogoUrl(data.header.logoUrl);
        }
      })
      .catch((err) => console.error("CMS read error:", err));
  }, [propLogoUrl]);

  const logoUrl = propLogoUrl || cmsLogoUrl || "/logo.jpg";
  const logoSlot = parseSlot(layout?.logo, "top-left");
  const brandSlot = parseSlot(layout?.brand, "top-center");
  const policiesSlot = parseSlot(layout?.policies, "top-right");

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
          background: "rgba(240, 240, 240, 0.9)",
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
          borderBottom: "1px solid rgba(0, 0, 0, 0.06)",
        }}
      />

      {/* Slot 1: Logo emblem */}
      {!logoSlot.hidden && (
        <div className={`hbs-slot hbs-slot-${logoSlot.slot} header-logo-slot`}>
          <div
            style={{
              width: "42px",
              height: "42px",
              borderRadius: "50%",
              overflow: "hidden",
              flexShrink: 0,
              boxShadow: "0 4px 14px rgba(0, 0, 0, 0.16)",
              border: "1px solid rgba(59, 35, 20, 0.16)",
              background: "#3b2314",
            }}
          >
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
          </div>
        </div>
      )}

      {/* Slot 2: Brand Wordmark matching the embossed serif font inside the logo */}
      {!brandSlot.hidden && (
        <div
          className={`hbs-slot hbs-slot-${brandSlot.slot} header-brand-slot ${cinzel.className}`}
          style={{ pointerEvents: "none" }}
        >
          <span className="brand-diamond" aria-hidden="true">✦</span>
          <span className="brand-wordmark">Handmade Best Seller</span>
          <span className="brand-diamond" aria-hidden="true">✦</span>
        </div>
      )}

      {/* Slot 3: Shipping, Returns & Privacy Policy Buttons */}
      {!policiesSlot.hidden && (
        <nav
          className={`hbs-slot hbs-slot-${policiesSlot.slot} header-policy-nav`}
          aria-label="Policies"
        >
          <Link href="/shipping-policy" className="policy-pill-btn">
            Shipping
          </Link>
          <Link href="/return-policy" className="policy-pill-btn">
            Returns
          </Link>
          <Link href="/privacy-policy" className="policy-pill-btn">
            Privacy
          </Link>
        </nav>
      )}

      <style>{`
        .header-brand-slot {
          display: flex;
          align-items: center;
          gap: 12px;
          white-space: nowrap;
        }
        .brand-wordmark {
          font-size: clamp(13px, 1.45vw, 19px);
          font-weight: 600;
          letter-spacing: 0.22em;
          color: #2c1a0e;
          text-transform: uppercase;
          line-height: 1;
        }
        .brand-diamond {
          font-size: 10px;
          color: #8a6c56;
          line-height: 1;
        }
        .header-policy-nav {
          display: flex;
          align-items: center;
          gap: 7px;
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
        }
        .policy-pill-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          height: 30px;
          padding: 0 12px;
          border-radius: 999px;
          background: var(--hbs-btn-bg, rgba(255, 255, 255, 0.92));
          border: 1px solid var(--hbs-btn-border, rgba(0, 0, 0, 0.14));
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
          color: var(--hbs-btn-text, #222222);
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.02em;
          text-decoration: none;
          transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease, transform 0.15s ease;
          white-space: nowrap;
        }
        .policy-pill-btn:hover {
          background: var(--hbs-btn-hover-bg, #2c1a0e);
          border-color: var(--hbs-btn-hover-bg, #2c1a0e);
          color: var(--hbs-btn-hover-text, #ffffff);
          transform: translateY(-1px);
        }
        @media (max-width: 900px) {
          .header-policy-nav {
            display: none !important;
          }
          .brand-wordmark {
            font-size: 14px;
            letter-spacing: 0.16em;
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
