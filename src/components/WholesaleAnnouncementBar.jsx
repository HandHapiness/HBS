import React from "react";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";

export const ANNOUNCEMENT_BAR_HEIGHT = 28;

export default function WholesaleAnnouncementBar() {
  const { openUnlockWholesale } = useCustomer();
  const { t, formatUsd, isDark } = useStorefront();

  const thresholdText = formatUsd(200);

  return (
    <>
      <button
        type="button"
        className="hbs-announcement-bar"
        onClick={() => openUnlockWholesale(null)}
        aria-label={t("banner.wholesaleText", { amount: thresholdText })}
        style={{
          background: isDark ? "#2a180d" : "#3b2314",
          color: "#f8f3ed",
          borderBottom: isDark
            ? "1px solid rgba(214, 184, 156, 0.25)"
            : "1px solid rgba(255, 255, 255, 0.12)",
        }}
      >
        <span className="hbs-ann-inner">
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ flexShrink: 0, opacity: 0.92 }}
          >
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span className="hbs-ann-text">
            {t("banner.wholesaleText", { amount: thresholdText })}
          </span>
          <span className="hbs-ann-cta">
            {t("banner.wholesaleCta")}
          </span>
        </span>
      </button>

      <style>{`
        .hbs-announcement-bar {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: var(--hbs-top-bar-offset, 28px);
          z-index: 120;
          width: 100%;
          border: none;
          padding: 0 10px;
          margin: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
          overflow: hidden;
          transition: background 0.18s ease;
        }
        .hbs-announcement-bar:hover {
          background: #2c1a0e !important;
        }
        .hbs-ann-inner {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          max-width: 100%;
          min-width: 0;
          white-space: nowrap;
        }
        .hbs-ann-text {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.02em;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .hbs-ann-cta {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          padding: 2px 7px;
          border-radius: 999px;
          background: rgba(248, 243, 237, 0.18);
          color: #f8f3ed;
          flex-shrink: 0;
        }
        @media (max-width: 480px) {
          .hbs-ann-text {
            font-size: 10px;
            letter-spacing: 0.01em;
          }
          .hbs-ann-cta {
            display: none;
          }
        }
      `}</style>
    </>
  );
}
