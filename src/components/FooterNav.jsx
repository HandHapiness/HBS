import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";
import { parseSlot } from "@/lib/layoutConfig";
import { SMART_COLLECTION_NAMES as COLLECTION_NAMES } from "@/lib/smartCollections";

// Configurable editorial navigation (Collections opens inward/up/down based on assigned slot)
export default function FooterNav({
  onContactClick,
  collectionsData = [],
  activeCollectionIdx = 0,
  onCollectionSwitch,
  slot = "bottom-right",
}) {
  const slotInfo = parseSlot(slot, "bottom-right");
  const isTopSlot = slotInfo.edge === "top";
  const isLeftSlot = slotInfo.align === "left";
  const isCenterSlot = slotInfo.align === "center";
  const [showCollections, setShowCollections] = useState(false);
  const [hoveredCollection, setHoveredCollection] = useState(null);
  const dropdownRef = useRef(null);
  const timeoutRef = useRef(null);
  const { customer, openUnlockWholesale } = useCustomer();
  const { t, tLabel, formatUsd, isDark } = useStorefront();

  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowCollections(false);
      }
    };
    if (showCollections) {
      document.addEventListener("mousedown", handleClick);
    }
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showCollections]);

  const handleCollectionClick = (index) => {
    if (onCollectionSwitch) onCollectionSwitch(index);
    setShowCollections(false);
    setHoveredCollection(null);
  };

  const handleDropdownEnter = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setShowCollections(true);
  };

  const handleDropdownLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setShowCollections(false);
      setHoveredCollection(null);
    }, 280);
  };

  const previewItems =
    hoveredCollection !== null && collectionsData[hoveredCollection]
      ? collectionsData[hoveredCollection].slice(0, 8)
      : [];

  if (slotInfo.hidden) return null;

  return (
    <nav
      className={`hbs-slot hbs-slot-${slotInfo.slot} footer-right-nav`}
      aria-label="Store navigation"
    >
      {/* Collections Dropdown (direction adapts to top vs bottom slot) */}
      <div
        ref={dropdownRef}
        style={{ position: "relative" }}
        onMouseEnter={handleDropdownEnter}
        onMouseLeave={handleDropdownLeave}
      >
        <NavItem
          label={t("nav.collections")}
          number="01"
          onClick={() => setShowCollections((prev) => !prev)}
          isActive={showCollections}
          isDark={isDark}
        />

        <AnimatePresence>
          {showCollections && (
            <motion.div
              initial={{ opacity: 0, y: isTopSlot ? -8 : 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: isTopSlot ? -8 : 8, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
              className="collections-dropdown-up"
              style={{
                position: "absolute",
                ...(isTopSlot
                  ? { top: "calc(100% + 12px)" }
                  : { bottom: "calc(100% + 12px)" }),
                ...(isLeftSlot
                  ? { left: 0 }
                  : isCenterSlot
                  ? { left: "50%", transform: "translateX(-50%)" }
                  : { right: 0 }),
                display: "flex",
                flexDirection: isLeftSlot ? "row-reverse" : "row",
                background: isDark
                  ? "linear-gradient(135deg, rgba(22, 22, 28, 0.97) 0%, rgba(16, 16, 20, 0.96) 100%)"
                  : "linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(250, 248, 245, 0.94) 100%)",
                backdropFilter: "blur(36px) saturate(180%)",
                WebkitBackdropFilter: "blur(36px) saturate(180%)",
                borderRadius: "16px",
                border: isDark
                  ? "1px solid rgba(255, 255, 255, 0.14)"
                  : "1px solid rgba(0, 0, 0, 0.08)",
                boxShadow: isDark
                  ? "0 16px 48px rgba(0, 0, 0, 0.55)"
                  : "0 12px 44px rgba(0, 0, 0, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.7)",
                overflow: "hidden",
                minWidth: "200px",
              }}
            >
              {/* Preview panel opens inward based on slot alignment */}
              <AnimatePresence mode="wait">
                {hoveredCollection !== null && previewItems.length > 0 && (
                  <motion.div
                    key={`preview-${hoveredCollection}`}
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 256 }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    style={{
                      ...(isLeftSlot
                        ? {
                            borderLeft: isDark
                              ? "1px solid rgba(255,255,255,0.08)"
                              : "1px solid rgba(0,0,0,0.06)",
                          }
                        : {
                            borderRight: isDark
                              ? "1px solid rgba(255,255,255,0.08)"
                              : "1px solid rgba(0,0,0,0.06)",
                          }),
                      overflow: "hidden",
                      flexShrink: 0,
                    }}
                  >
                    <div
                      style={{
                        width: "256px",
                        padding: "10px",
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "7px",
                        maxHeight: "300px",
                        overflowY: "auto",
                        scrollbarWidth: "none",
                      }}
                    >
                      {previewItems.map((item, idx) => (
                        <div
                          key={(item.title || "item") + idx}
                          onClick={() => handleCollectionClick(hoveredCollection)}
                          style={{
                            borderRadius: "9px",
                            overflow: "hidden",
                            background: isDark ? "#1e1e26" : "#f5f5f5",
                            cursor: "pointer",
                            aspectRatio: "1",
                            position: "relative",
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.image_url}
                            alt={item.title}
                            loading="lazy"
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                              display: "block",
                            }}
                          />
                          {item.price && (
                            <div
                              style={{
                                position: "absolute",
                                bottom: "5px",
                                right: "5px",
                                background: "rgba(0,0,0,0.78)",
                                color: "#fff",
                                fontSize: "9px",
                                fontWeight: "600",
                                padding: "2px 5px",
                                borderRadius: "5px",
                              }}
                            >
                              {formatUsd(item.price)}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div style={{ padding: "8px 0", minWidth: "196px" }}>
                {COLLECTION_NAMES.map((name, index) => {
                  const isActive = activeCollectionIdx === index;
                  const isHovered = hoveredCollection === index;
                  const itemCount = collectionsData[index]?.length || 0;
                  return (
                    <div
                      key={name}
                      onClick={() => handleCollectionClick(index)}
                      onMouseEnter={() => setHoveredCollection(index)}
                      style={{
                        padding: "9px 18px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        background: isHovered
                          ? isDark
                            ? "rgba(255,255,255,0.06)"
                            : "rgba(0,0,0,0.04)"
                          : "transparent",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                        <div
                          style={{
                            width: "5px",
                            height: "5px",
                            borderRadius: "50%",
                            background: isActive
                              ? isDark
                                ? "#d6b89c"
                                : "#3b2314"
                              : "transparent",
                            flexShrink: 0,
                          }}
                        />
                        <span
                          style={{
                            fontSize: "12.5px",
                            fontWeight: isActive ? "600" : "400",
                            color: isActive
                              ? isDark
                                ? "#f5f5f4"
                                : "#111"
                              : isDark
                                ? "#c4c4cc"
                                : "#444",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {tLabel(name)}
                        </span>
                      </div>
                      <span style={{ fontSize: "10px", color: isDark ? "#71717a" : "#999" }}>
                        {itemCount}
                      </span>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <NavItem label={t("nav.contact")} number="02" onClick={onContactClick} isDark={isDark} />

      {!customer && (
        <NavItem
          label={t("nav.wholesale50")}
          number="03"
          onClick={() => openUnlockWholesale(null)}
          isDark={isDark}
        />
      )}

      <style>{`
        .footer-right-nav {
          display: flex;
          align-items: center;
          gap: 16px;
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
        }
        .collections-dropdown-up div::-webkit-scrollbar {
          display: none;
        }
        @media (max-width: 1120px) {
          .footer-right-nav {
            gap: 11px;
          }
          .footer-nav-num {
            display: none !important;
          }
        }
        @media (max-width: 820px) {
          .footer-right-nav {
            display: none !important;
          }
        }
      `}</style>
    </nav>
  );
}

function NavItem({ label, number, onClick, isActive = false, isDark = false }) {
  return (
    <div
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "baseline",
        gap: "4px",
        cursor: "pointer",
        opacity: isActive ? 1 : 0.78,
        transition: "opacity 0.2s ease",
        whiteSpace: "nowrap",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.opacity = "1";
      }}
      onMouseLeave={(e) => {
        if (!isActive) e.currentTarget.style.opacity = "0.78";
      }}
    >
      <span
        className="footer-nav-num"
        style={{
          fontSize: "9px",
          fontWeight: "500",
          color: isDark ? "#a1a1aa" : "#888",
        }}
      >
        {number}
      </span>
      <span
        style={{
          fontSize: "10.5px",
          fontWeight: "600",
          letterSpacing: "0.08em",
          color: "var(--hbs-nav-text, #111)",
          textTransform: "uppercase",
        }}
      >
        {label}
      </span>
    </div>
  );
}
