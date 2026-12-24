import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";
import { parseSlot } from "@/lib/layoutConfig";

let cachedFooterAvg = null;

// Configurable storefront actions: Reviews (4.8), Chat with us, Account, and Cart
export default function FooterLeftNav({ onChatClick, slot = "bottom-left" }) {
  const slotInfo = parseSlot(slot, "bottom-left");
  const [avgRating, setAvgRating] = useState(cachedFooterAvg || 4.8);
  const { t, isDark } = useStorefront();

  useEffect(() => {
    if (cachedFooterAvg) return;
    fetch("/api/reviews?summary=1")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.summary && data.summary.total > 0) {
          cachedFooterAvg = data.summary.average;
          setAvgRating(data.summary.average);
        }
      })
      .catch(() => {});
  }, []);

  const {
    customer,
    cartSummary,
    setCartDrawerOpen,
    setAuthModalMode,
    setAuthModalOpen,
  } = useCustomer();

  const cartQty = cartSummary?.totalQty || 0;

  const handleAccountClick = () => {
    setAuthModalMode("login");
    setAuthModalOpen(true);
  };

  const handleCartClick = () => {
    setCartDrawerOpen(true);
  };

  if (slotInfo.hidden) return null;

  return (
    <nav
      className={`hbs-slot hbs-slot-${slotInfo.slot} footer-left-nav`}
      aria-label="Customer actions"
    >
      {/* Reviews (4.8) — placed before Chat with us */}
      <Link
        href="/reviews"
        className="footer-left-btn footer-left-reviews"
        aria-label={`${t("nav.reviews")} (${Number(avgRating).toFixed(1)})`}
      >
        <span style={{ color: isDark ? "#f59e0b" : "#d97706", fontSize: "12px", lineHeight: 1 }} aria-hidden="true">★</span>
        <span>{t("nav.reviews")} ({Number(avgRating).toFixed(1)})</span>
      </Link>

      {/* Chat with us */}
      <button
        type="button"
        onClick={onChatClick}
        className="footer-left-btn footer-left-chat"
        aria-label={t("nav.chatWithUs")}
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <span className="chat-label-full">{t("nav.chatWithUs")}</span>
        <span className="chat-label-short">{t("nav.contact")}</span>
      </button>

      {/* Account */}
      {customer ? (
        <Link href="/account" className="footer-left-btn" aria-label={t("nav.account")}>
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span>{t("nav.account")}</span>
        </Link>
      ) : (
        <button
          type="button"
          onClick={handleAccountClick}
          className="footer-left-btn"
          aria-label={t("nav.account")}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span>{t("nav.account")}</span>
        </button>
      )}

      {/* Cart */}
      <button
        type="button"
        onClick={handleCartClick}
        className="footer-left-btn footer-left-cart"
        aria-label={t("nav.cart")}
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
        <span>{t("nav.cart")}</span>
        <span className="footer-cart-badge">{cartQty}</span>
      </button>

      <style>{`
        .footer-left-nav {
          display: flex;
          align-items: center;
          gap: 7px;
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
        }
        .footer-left-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          height: 30px;
          padding: 0 11px;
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
          white-space: nowrap;
          transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease, transform 0.15s ease;
        }
        .footer-left-btn:hover {
          background: var(--hbs-btn-hover-bg, #3b2314);
          border-color: var(--hbs-btn-hover-bg, #3b2314);
          color: var(--hbs-btn-hover-text, #ffffff);
          transform: translateY(-1px);
        }
        .footer-left-cart {
          background: var(--hbs-accent-bg, #3b2314);
          border-color: var(--hbs-accent-bg, #3b2314);
          color: var(--hbs-accent-text, #f8f3ed);
        }
        .footer-left-cart:hover {
          background: var(--hbs-btn-hover-bg, #2c1a0e);
          border-color: var(--hbs-btn-hover-bg, #2c1a0e);
          color: var(--hbs-btn-hover-text, #ffffff);
        }
        .footer-cart-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 16px;
          height: 16px;
          padding: 0 4px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.22);
          font-size: 10px;
          font-weight: 700;
          line-height: 1;
        }
        .chat-label-short {
          display: none;
        }
        @media (max-width: 1160px) {
          .footer-left-nav {
            gap: 5px;
          }
          .footer-left-btn {
            padding: 0 9px;
            font-size: 10.5px;
          }
          .chat-label-full {
            display: none;
          }
          .chat-label-short {
            display: inline;
          }
        }
        @media (max-width: 820px) {
          .footer-left-nav {
            display: none !important;
          }
        }
      `}</style>
    </nav>
  );
}
