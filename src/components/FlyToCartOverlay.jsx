import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

// Global helper callable from GridUI, GalleryLightbox, etc.
export function triggerFlyToCart({ imageUrl = "", sourceEl = null, startX, startY, badge = "" } = {}) {
  if (typeof window === "undefined") return;
  let sx = typeof startX === "number" ? startX : window.innerWidth / 2;
  let sy = typeof startY === "number" ? startY : window.innerHeight * 0.44;

  if (sourceEl && typeof sourceEl.getBoundingClientRect === "function") {
    const r = sourceEl.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      sx = r.left + r.width / 2;
      sy = r.top + r.height / 2;
    }
  }

  window.dispatchEvent(
    new CustomEvent("hbs:fly-to-cart", {
      detail: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        imageUrl: String(imageUrl || "").trim(),
        startX: sx,
        startY: sy,
        badge: String(badge || "").trim(),
      },
    })
  );
}

function findVisibleCartTarget() {
  if (typeof document === "undefined") return null;
  const nodes = Array.from(document.querySelectorAll('[data-hbs-cart-target="true"]'));
  // Prefer floating dock target first when visible
  nodes.sort((a, b) => {
    const aPri = a.getAttribute("data-hbs-cart-priority") === "floating" ? 0 : 1;
    const bPri = b.getAttribute("data-hbs-cart-priority") === "floating" ? 0 : 1;
    return aPri - bPri;
  });
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    if (
      r.width > 0 &&
      r.height > 0 &&
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      parseFloat(style.opacity || "1") > 0.05
    ) {
      return {
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
      };
    }
  }
  return { x: 44, y: window.innerHeight - 44 };
}

export default function FlyToCartOverlay() {
  const [flights, setFlights] = useState([]);
  const timersRef = useRef(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    const onFly = (e) => {
      const detail = e?.detail;
      if (!detail) return;
      const target = findVisibleCartTarget();
      if (!target) return;

      const flight = {
        id: detail.id || `${Date.now()}-${Math.random()}`,
        imageUrl: detail.imageUrl,
        badge: detail.badge,
        startX: detail.startX,
        startY: detail.startY,
        endX: target.x,
        endY: target.y,
      };

      setFlights((prev) => [...prev.slice(-4), flight]);

      const bumpTimer = window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent("hbs:cart-basket-bump"));
      }, 560);

      const cleanTimer = window.setTimeout(() => {
        setFlights((prev) => prev.filter((item) => item.id !== flight.id));
        timers.delete(flight.id);
      }, 820);

      timers.set(flight.id, [bumpTimer, cleanTimer]);
    };

    window.addEventListener("hbs:fly-to-cart", onFly);
    return () => {
      window.removeEventListener("hbs:fly-to-cart", onFly);
      timers.forEach((pair) => {
        clearTimeout(pair[0]);
        clearTimeout(pair[1]);
      });
      timers.clear();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: 9999,
        overflow: "hidden",
      }}
    >
      <AnimatePresence>
        {flights.map((f) => {
          const midX = (f.startX + f.endX) / 2;
          const midY = Math.min(f.startY, f.endY) - Math.min(120, Math.max(52, Math.abs(f.startX - f.endX) * 0.28));
          return (
            <motion.div
              key={f.id}
              initial={{
                x: f.startX - 28,
                y: f.startY - 28,
                scale: 1.08,
                opacity: 1,
                rotate: -6,
              }}
              animate={{
                x: [f.startX - 28, midX - 28, f.endX - 28],
                y: [f.startY - 28, midY - 28, f.endY - 28],
                scale: [1.08, 0.92, 0.26],
                opacity: [1, 1, 0.15],
                rotate: [-6, 8, 16],
              }}
              exit={{ opacity: 0, scale: 0.2 }}
              transition={{
                duration: 0.68,
                times: [0, 0.42, 1],
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                width: "56px",
                height: "56px",
                borderRadius: "14px",
                overflow: "visible",
                boxShadow: "0 12px 30px rgba(59, 35, 20, 0.38)",
                border: "2px solid #f8f3ed",
                background: "#3b2314",
              }}
            >
              {f.imageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={f.imageUrl}
                  alt=""
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    borderRadius: "12px",
                    display: "block",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#f8f3ed",
                    fontSize: "18px",
                    fontWeight: 700,
                  }}
                >
                  +
                </div>
              )}
              {f.badge && (
                <span
                  style={{
                    position: "absolute",
                    top: "-7px",
                    right: "-7px",
                    minWidth: "20px",
                    height: "20px",
                    padding: "0 5px",
                    borderRadius: "999px",
                    background: "#dc2626",
                    color: "#fff",
                    fontSize: "10px",
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "1.5px solid #fff",
                    lineHeight: 1,
                    boxShadow: "0 2px 6px rgba(0,0,0,0.28)",
                  }}
                >
                  {f.badge}
                </span>
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
