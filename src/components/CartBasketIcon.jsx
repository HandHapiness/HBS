import React from "react";

// Fresh woven shopping basket icon replacing the old tote bag symbol
export default function CartBasketIcon({ size = 18, strokeWidth = 2.05, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 10.5h14l-1.5 8.1a2 2 0 0 1-2 1.65H8.5a2 2 0 0 1-2-1.65L5 10.5Z" />
      <path d="M3 10.5h18" />
      <path d="M8.5 10.5 11 4.5" />
      <path d="M15.5 10.5 13 4.5" />
      <path d="M10 14.5v2.2" />
      <path d="M14 14.5v2.2" />
    </svg>
  );
}
