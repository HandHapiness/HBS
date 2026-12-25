import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";
import { parseSlot } from "@/lib/layoutConfig";
import CartBasketIcon from "@/components/CartBasketIcon";

let cachedFooterAvg = null;

// Configurable storefront actions: Reviews (4.8), Chat with us, Account, and Cart
export default function FooterLeftNav({ onChatClick, slot = "bottom-left" }) {
  const slotInfo = parseSlot(slot, "bottom-left");
  const [avgRating, setAvgRating] = useState(cachedFooterAvg || 4.8);
  const [bump, setBump] = useState(false);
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

  useEffect(() => {
    let timer = null;
    const onBump = () => {
      setBump(false);
      window.requestAnimationFrame(() => {
        setBump(true);
        if (timer) clearTimeout(timer);
        timer = window.setTimeout(() => setBump(false), 460);
      });
    };
    window.addEventListener("hbs:cart-basket-bump", onBump);
    return () => {
      window.removeEventListener("hbs:cart-basket-bump", onBump);
      if (timer) clearTimeout(timer);
    };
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
        <span className="reviews-label-full">{t("nav.reviews")} ({Number(avgRating).toFixed(1)})</span>
        <span className="reviews-label-short">{Number(avgRating).toFixed(1)}</span>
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

      {/* Cart (new woven basket symbol + floating item count bubble) */}
      <button
        type="button"
        data-hbs-cart-target="true"
        data-hbs-cart-priority="desktop"
        onClick={handleCartClick}
        className={`footer-left-btn footer-left-cart ${bump ? "is-bumping" : ""}`}
        aria-label={`${t("nav.cart")} (${cartQty})`}
      >
        <CartBasketIcon size={14} strokeWidth={2.1} />
        <span>{t("nav.cart")}</span>
        <span className={`footer-cart-bubble ${cartQty > 0 ? "has-items" : ""} ${bump ? "is-popping" : ""}`}>
          {cartQty}
        </span>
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
          position: relative;
          background: var(--hbs-accent-bg, #3b2314);
          border-color: var(--hbs-accent-bg, #3b2314);
          color: var(--hbs-accent-text, #f8f3ed);
          overflow: visible;
        }
        .footer-left-cart:hover {
          background: var(--hbs-btn-hover-bg, #2c1a0e);
          border-color: var(--hbs-btn-hover-bg, #2c1a0e);
          color: var(--hbs-btn-hover-text, #ffffff);
        }
        .footer-cart-bubble {
          position: absolute;
          top: -8px;
          right: -7px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 18px;
          height: 18px;
          padding: 0 4.5px;
          border-radius: 999px;
          background: ${isDark ? "#52525b" : "#57534e"};
          color: #ffffff;
          font-size: 9.5px;
          font-weight: 800;
          line-height: 1;
          border: 2px solid ${isDark ? "#0c0c10" : "#f0f0f0"};
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.22);
          pointer-events: none;
        }
        .footer-cart-bubble.has-items {
          background: #dc2626;
        }
        @keyframes hbsDesktopBasketBump {
          0% { transform: scale(1); }
          35% { transform: scale(1.16); }
          100% { transform: scale(1); }
        }
        @keyframes hbsDesktopBubblePop {
          0% { transform: scale(1); }
          40% { transform: scale(1.4); }
          100% { transform: scale(1); }
        }
        .footer-left-cart.is-bumping {
          animation: hbsDesktopBasketBump 0.42s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .footer-cart-bubble.is-popping {
          animation: hbsDesktopBubblePop 0.42s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .chat-label-short,
        .reviews-label-short {
          display: none;
        }
        @media (max-width: 1360px) {
          .footer-left-nav {
            gap: 5px;
          }
          .footer-left-btn {
            padding: 0 8px;
            font-size: 10.5px;
            gap: 4px;
          }
          .chat-label-full,
          .reviews-label-full {
            display: none;
          }
          .chat-label-short,
          .reviews-label-short {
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
