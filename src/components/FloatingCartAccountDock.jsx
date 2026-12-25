import React, { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/router";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";
import CartBasketIcon from "@/components/CartBasketIcon";

const POS_STORAGE_KEY = "hbs_floating_dock_pos_v1";
const DOCK_MARGIN = 10;
const OBSTACLE_SELECTORS = [
  ".hbs-announcement-bar",
  ".control-bar-island",
  ".hbs-var-bar",
  ".gl-cta-footer",
  ".gl-mobile-topbar",
  ".site-header",
  ".mobile-hamburger-top",
];

function rectsOverlap(a, b, pad = 8) {
  return !(
    a.right + pad <= b.left ||
    a.left - pad >= b.right ||
    a.bottom + pad <= b.top ||
    a.top - pad >= b.bottom
  );
}

function isVisibleRect(r, el) {
  if (!r || r.width < 12 || r.height < 12) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity || "1") < 0.1) {
    return false;
  }
  return true;
}

function clampPos(x, y, w, h, vw, vh) {
  const minX = DOCK_MARGIN;
  const maxX = Math.max(minX, vw - w - DOCK_MARGIN);
  const minY = DOCK_MARGIN;
  const maxY = Math.max(minY, vh - h - DOCK_MARGIN);
  return {
    x: Math.min(maxX, Math.max(minX, x)),
    y: Math.min(maxY, Math.max(minY, y)),
  };
}

function findBestClearPosition(pref, w, h, vw, vh, obstacles) {
  const base = clampPos(pref.x, pref.y, w, h, vw, vh);
  const makeRect = (p) => ({ left: p.x, top: p.y, right: p.x + w, bottom: p.y + h });

  if (!obstacles.some((ob) => rectsOverlap(makeRect(base), ob, 8))) {
    return base;
  }

  // Generate candidate clear slots: prioritize shifting straight up above overlapping elements,
  // then side corners (left/right lower-mid, mid, upper-safe)
  const candidates = [];
  for (const ob of obstacles) {
    if (rectsOverlap(makeRect(base), ob, 8)) {
      candidates.push(clampPos(base.x, ob.top - h - 12, w, h, vw, vh));
      candidates.push(clampPos(DOCK_MARGIN, ob.top - h - 12, w, h, vw, vh));
      candidates.push(clampPos(vw - w - DOCK_MARGIN, ob.top - h - 12, w, h, vw, vh));
      candidates.push(clampPos(base.x, ob.bottom + 12, w, h, vw, vh));
    }
  }

  // General fallback empty zones along left/right edges
  candidates.push(
    clampPos(DOCK_MARGIN, vh - h - 120, w, h, vw, vh),
    clampPos(vw - w - DOCK_MARGIN, vh - h - 120, w, h, vw, vh),
    clampPos(DOCK_MARGIN, vh - h - 220, w, h, vw, vh),
    clampPos(vw - w - DOCK_MARGIN, vh - h - 220, w, h, vw, vh),
    clampPos(DOCK_MARGIN, 74, w, h, vw, vh),
    clampPos(vw - w - DOCK_MARGIN, 74, w, h, vw, vh)
  );

  // Pick closest non-overlapping candidate to user's preferred spot
  let best = null;
  let bestDist = Infinity;
  for (const c of candidates) {
    const r = makeRect(c);
    if (obstacles.some((ob) => rectsOverlap(r, ob, 8))) continue;
    const dist = Math.hypot(c.x - base.x, c.y - base.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }

  return best || clampPos(DOCK_MARGIN, 74, w, h, vw, vh);
}

export default function FloatingCartAccountDock({ forceVisible = false }) {
  const router = useRouter();
  const {
    customer,
    cartSummary,
    cartDrawerOpen,
    authModalOpen,
    setCartDrawerOpen,
  } = useCustomer();
  const { isDark, t } = useStorefront();

  const dockRef = useRef(null);
  const dragStateRef = useRef({
    active: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  });

  const [mounted, setMounted] = useState(false);
  const [prefPos, setPrefPos] = useState(null); // User's saved/default {x, y}
  const [renderPos, setRenderPos] = useState(null); // Collision-adjusted {x, y}
  const [isDragging, setIsDragging] = useState(false);
  const [bump, setBump] = useState(false);
  const [modalHidden, setModalHidden] = useState(false);
  const bumpTimerRef = useRef(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef(null);
  const activePointerListenersRef = useRef(null);

  const cartQty = cartSummary?.totalQty || 0;

  // Hydrate mount + saved preferred position
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let initial = { x: DOCK_MARGIN, y: vh - 62 };
      try {
        const raw = window.localStorage.getItem(POS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
            initial = clampPos(parsed.x, parsed.y, 108, 46, vw, vh);
          }
        }
      } catch {}
      setPrefPos(initial);
      setRenderPos(initial);
      setMounted(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Re-evaluate collision avoidance so the dock automatically shifts to empty space
  const syncClearPosition = useCallback(() => {
    if (typeof window === "undefined" || !prefPos || dragStateRef.current.active) return;
    const dockEl = dockRef.current;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = dockEl ? dockEl.offsetWidth || 108 : 108;
    const h = dockEl ? dockEl.offsetHeight || 46 : 46;

    // Hide dock if Checkout modal (or any blocking modal marking data-hbs-modal-blocking) is open
    const blockingModal = document.querySelector('[data-hbs-modal-blocking="true"]');
    setModalHidden(Boolean(blockingModal));

    const obstacles = [];
    for (const sel of OBSTACLE_SELECTORS) {
      const els = document.querySelectorAll(sel);
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (isVisibleRect(r, el)) {
          obstacles.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
        }
      }
    }

    const next = findBestClearPosition(prefPos, w, h, vw, vh, obstacles);
    setRenderPos((prev) => {
      if (prev && Math.abs(prev.x - next.x) < 2 && Math.abs(prev.y - next.y) < 2) {
        return prev;
      }
      return next;
    });
  }, [prefPos]);

  useEffect(() => {
    if (!mounted || !prefPos) return;
    let rafId = window.requestAnimationFrame(syncClearPosition);

    const onResize = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(syncClearPosition);
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);

    // Lightweight periodic/mutation check catches opening product action bars, variation cards, and modals
    const mo = new MutationObserver((mutations) => {
      const dockEl = dockRef.current;
      const hasExternal = mutations.some((m) => !dockEl || !dockEl.contains(m.target));
      if (!hasExternal) return;
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(syncClearPosition);
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });

    const interval = window.setInterval(syncClearPosition, 450);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      mo.disconnect();
      window.clearInterval(interval);
    };
  }, [mounted, prefPos, syncClearPosition]);

  // Listen for fly-to-basket arrival bump
  useEffect(() => {
    const onBump = () => {
      setBump(false);
      window.requestAnimationFrame(() => {
        setBump(true);
        if (bumpTimerRef.current) clearTimeout(bumpTimerRef.current);
        bumpTimerRef.current = window.setTimeout(() => setBump(false), 480);
      });
    };
    window.addEventListener("hbs:cart-basket-bump", onBump);
    return () => {
      window.removeEventListener("hbs:cart-basket-bump", onBump);
      if (bumpTimerRef.current) clearTimeout(bumpTimerRef.current);
      if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
      if (activePointerListenersRef.current) {
        activePointerListenersRef.current();
        activePointerListenersRef.current = null;
      }
    };
  }, []);

  const handlePointerDown = (e) => {
    if (!renderPos || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (activePointerListenersRef.current) {
      activePointerListenersRef.current();
      activePointerListenersRef.current = null;
    }

    const pointerId = e.pointerId;
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const originX = renderPos.x;
    const originY = renderPos.y;
    let moved = false;
    let latestPos = { x: originX, y: originY };

    dragStateRef.current = {
      active: true,
      pointerId,
      startClientX,
      startClientY,
      originX,
      originY,
      moved: false,
    };

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;
      if (!moved && Math.hypot(dx, dy) >= 8) {
        moved = true;
        dragStateRef.current.moved = true;
        setIsDragging(true);
      }
      if (!moved) return;
      const dockEl = dockRef.current;
      const w = dockEl ? dockEl.offsetWidth || 108 : 108;
      const h = dockEl ? dockEl.offsetHeight || 46 : 46;
      const clamped = clampPos(originX + dx, originY + dy, w, h, window.innerWidth, window.innerHeight);
      latestPos = clamped;
      setRenderPos(clamped);
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      activePointerListenersRef.current = null;
    };

    const onUp = (ev) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      dragStateRef.current.active = false;
      dragStateRef.current.pointerId = null;
      dragStateRef.current.moved = false;
      setIsDragging(false);

      if (moved) {
        suppressClickRef.current = true;
        if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
        suppressTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 160);
        setPrefPos(latestPos);
        try {
          window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(latestPos));
        } catch {}
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    activePointerListenersRef.current = cleanup;
  };

  const handleCartTap = (e) => {
    if (suppressClickRef.current || dragStateRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
      return;
    }
    e.stopPropagation();
    setCartDrawerOpen(true);
  };

  const handleAccountTap = (e) => {
    if (suppressClickRef.current || dragStateRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
      return;
    }
    e.stopPropagation();
    router.push("/account");
  };

  const hiddenByPopup = cartDrawerOpen || authModalOpen || modalHidden;
  if (!mounted || !renderPos || hiddenByPopup) return null;

  return (
    <>
      <div
        ref={dockRef}
        className={`hbs-floating-dock ${forceVisible ? "force-visible" : ""} ${isDragging ? "is-dragging" : ""}`}
        aria-label="Floating Cart and Account"
        onPointerDown={handlePointerDown}
        style={{
          left: `${renderPos.x}px`,
          top: `${renderPos.y}px`,
          background: isDark ? "rgba(20, 20, 26, 0.92)" : "rgba(255, 255, 255, 0.92)",
          border: isDark ? "1px solid rgba(214, 184, 156, 0.28)" : "1px solid rgba(59, 35, 20, 0.16)",
          boxShadow: isDragging
            ? isDark
              ? "0 16px 38px rgba(0, 0, 0, 0.65)"
              : "0 16px 34px rgba(59, 35, 20, 0.28)"
            : isDark
            ? "0 8px 24px rgba(0, 0, 0, 0.48)"
            : "0 8px 24px rgba(0, 0, 0, 0.14)",
          transition: isDragging
            ? "none"
            : "left 0.34s cubic-bezier(0.22, 1, 0.36, 1), top 0.34s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease",
        }}
      >
        {/* Subtle drag handle indicator */}
        <span className="hbs-dock-grip" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>

        {/* New Shopping Basket Button with floating item-count bubble */}
        <button
          type="button"
          data-hbs-cart-target="true"
          data-hbs-cart-priority="floating"
          className={`hbs-dock-btn hbs-dock-cart ${bump ? "is-bumping" : ""}`}
          aria-label={`${t("nav.cart")} (${cartQty})`}
          onClick={handleCartTap}
        >
          <CartBasketIcon size={18} strokeWidth={2.05} />
          <span
            className={`hbs-dock-bubble ${cartQty > 0 ? "has-items" : ""} ${bump ? "is-popping" : ""}`}
            aria-hidden="true"
          >
            {cartQty}
          </span>
        </button>

        {/* Attached Account / User Symbol */}
        <button
          type="button"
          className="hbs-dock-btn hbs-dock-account"
          aria-label={customer ? t("nav.myAccount") : t("nav.account")}
          onClick={handleAccountTap}
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          {customer && <span className="hbs-dock-online-dot" aria-hidden="true" />}
        </button>
      </div>

      <style>{`
        .hbs-floating-dock {
          position: fixed;
          z-index: 2150;
          display: none;
          align-items: center;
          gap: 6px;
          padding: 5px 6px 5px 7px;
          border-radius: 999px;
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
          cursor: grab;
        }
        .hbs-floating-dock.is-dragging {
          cursor: grabbing;
          transform: scale(1.04);
        }
        .hbs-floating-dock.force-visible {
          display: inline-flex;
        }
        .hbs-dock-grip {
          display: grid;
          grid-template-columns: repeat(2, 3px);
          gap: 2.5px;
          padding: 0 2px;
          opacity: 0.42;
          pointer-events: none;
        }
        .hbs-dock-grip i {
          display: block;
          width: 3px;
          height: 3px;
          border-radius: 50%;
          background: ${isDark ? "#d6b89c" : "#3b2314"};
        }
        .hbs-dock-btn {
          position: relative;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          border: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          flex-shrink: 0;
          transition: transform 0.16s ease, background 0.18s ease;
        }
        .hbs-dock-btn:active {
          transform: scale(0.92);
        }
        .hbs-dock-cart {
          background: #3b2314;
          color: #f8f3ed;
          box-shadow: 0 3px 10px rgba(59, 35, 20, 0.34);
        }
        .hbs-dock-account {
          background: ${isDark ? "#272732" : "#f3eee8"};
          color: ${isDark ? "#f5f5f4" : "#2c1a0e"};
        }
        .hbs-dock-bubble {
          position: absolute;
          top: -7px;
          right: -6px;
          min-width: 19px;
          height: 19px;
          padding: 0 4.5px;
          border-radius: 999px;
          background: ${isDark ? "#52525b" : "#57534e"};
          color: #ffffff;
          font-size: 10px;
          font-weight: 800;
          line-height: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 2px solid ${isDark ? "#14141a" : "#ffffff"};
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.24);
          pointer-events: none;
          transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.2s ease;
        }
        .hbs-dock-bubble.has-items {
          background: #dc2626;
        }
        .hbs-dock-online-dot {
          position: absolute;
          top: 3px;
          right: 3px;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #16a34a;
          border: 1.5px solid ${isDark ? "#272732" : "#ffffff"};
          pointer-events: none;
        }
        @keyframes hbsBasketBump {
          0% { transform: scale(1); }
          32% { transform: scale(1.24) rotate(-8deg); }
          62% { transform: scale(0.95) rotate(5deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        @keyframes hbsBubblePop {
          0% { transform: scale(1); }
          40% { transform: scale(1.42); }
          100% { transform: scale(1); }
        }
        .hbs-dock-cart.is-bumping {
          animation: hbsBasketBump 0.44s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .hbs-dock-bubble.is-popping {
          animation: hbsBubblePop 0.42s cubic-bezier(0.22, 1, 0.36, 1);
        }
        @media (max-width: 820px) {
          .hbs-floating-dock {
            display: inline-flex;
          }
        }
      `}</style>
    </>
  );
}
