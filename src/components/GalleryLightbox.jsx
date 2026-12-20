import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function GalleryLightbox({ product, initialIndex = 0, onClose }) {
  const images = useMemo(() => {
    if (!product) return [];
    const seen = new Set();
    const list = [];
    for (const url of [product.image_url, ...(Array.isArray(product.gallery) ? product.gallery : [])]) {
      const clean = String(url || "").trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
    }
    return list;
  }, [product]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const touchStartX = useRef(null);
  const clickTimerRef = useRef(null);

  useEffect(() => {
    if (!product) return;
    setActiveIdx(Math.min(initialIndex || 0, Math.max(0, images.length - 1)));
    setZoomed(false);
    setOrigin({ x: 50, y: 50 });
  }, [product, initialIndex, images.length]);

  const goNext = () => {
    if (images.length <= 1) return;
    setZoomed(false);
    setOrigin({ x: 50, y: 50 });
    setActiveIdx((prev) => (prev + 1) % images.length);
  };

  const goPrev = () => {
    if (images.length <= 1) return;
    setZoomed(false);
    setOrigin({ x: 50, y: 50 });
    setActiveIdx((prev) => (prev - 1 + images.length) % images.length);
  };

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
      else if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product, images.length]);

  const handleImageClick = (e) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    // Distinguish single click (zoom in) vs double click (reset zoom)
    if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
    clickTimerRef.current = setTimeout(() => {
      setOrigin({ x, y });
      setZoomed(true);
    }, 180);
  };

  const handleImageDoubleClick = (e) => {
    e.stopPropagation();
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    setZoomed(false);
    setOrigin({ x: 50, y: 50 });
  };

  const handleMouseMove = (e) => {
    if (!zoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setOrigin({ x, y });
  };

  const handleTouchStart = (e) => {
    if (zoomed || e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (zoomed || touchStartX.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) > 45) {
      if (diff < 0) goNext();
      else goPrev();
    }
  };

  const selectThumb = (idx) => {
    setActiveIdx(idx);
    setZoomed(false);
    setOrigin({ x: 50, y: 50 });
  };

  return (
    <AnimatePresence>
      {product && images.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1300,
            background: "rgba(10, 10, 10, 0.92)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            display: "flex",
            flexDirection: "column",
            fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
            color: "#fff",
            userSelect: "none",
          }}
        >
          {/* Top bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "16px 24px",
              gap: "12px",
              borderBottom: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: "14px", fontWeight: "700", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {product.title}
              </div>
              <div style={{ fontSize: "11.5px", color: "#aaa", marginTop: "2px" }}>
                {activeIdx + 1} / {images.length} · {zoomed ? "Double-click to reset zoom" : "Click image to zoom in · Swipe / arrows to slide"}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => {
                  setZoomed((z) => !z);
                  if (zoomed) setOrigin({ x: 50, y: 50 });
                }}
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "1px solid rgba(255,255,255,0.16)",
                  color: "#fff",
                  borderRadius: "999px",
                  padding: "6px 12px",
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                {zoomed ? "Reset Zoom (1×)" : "Zoom In (2.2×)"}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close gallery"
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  border: "none",
                  background: "rgba(255,255,255,0.12)",
                  color: "#fff",
                  fontSize: "20px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ×
              </button>
            </div>
          </div>

          {/* Main image stage */}
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            style={{
              flex: 1,
              position: "relative",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              padding: "16px",
            }}
          >
            {images.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                aria-label="Previous image"
                style={{ ...arrowBtnStyle, left: "16px" }}
              >
                ‹
              </button>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={images[activeIdx]}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.2 }}
                onClick={handleImageClick}
                onDoubleClick={handleImageDoubleClick}
                onMouseMove={handleMouseMove}
                style={{
                  width: "100%",
                  height: "100%",
                  maxWidth: "920px",
                  maxHeight: "72vh",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  borderRadius: "16px",
                  cursor: zoomed ? "zoom-out" : "zoom-in",
                  position: "relative",
                }}
              >
                <img
                  src={images[activeIdx]}
                  alt={`${product.title} - view ${activeIdx + 1}`}
                  draggable={false}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "100%",
                    objectFit: "contain",
                    transform: zoomed ? "scale(2.2)" : "scale(1)",
                    transformOrigin: `${origin.x}% ${origin.y}%`,
                    transition: zoomed ? "transform 0.12s ease-out" : "transform 0.25s ease",
                    display: "block",
                    borderRadius: "12px",
                  }}
                />
              </motion.div>
            </AnimatePresence>

            {images.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                aria-label="Next image"
                style={{ ...arrowBtnStyle, right: "16px" }}
              >
                ›
              </button>
            )}
          </div>

          {/* Bottom horizontally scrollable thumbnail strip */}
          {images.length > 1 && (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                padding: "12px 20px 20px",
                borderTop: "1px solid rgba(255,255,255,0.08)",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  overflowX: "auto",
                  WebkitOverflowScrolling: "touch",
                  maxWidth: "100%",
                  paddingBottom: "4px",
                  scrollbarWidth: "none",
                }}
              >
                {images.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => selectThumb(idx)}
                    style={{
                      flexShrink: 0,
                      width: "58px",
                      height: "58px",
                      padding: 0,
                      borderRadius: "10px",
                      overflow: "hidden",
                      cursor: "pointer",
                      border: idx === activeIdx ? "2px solid #fff" : "2px solid transparent",
                      opacity: idx === activeIdx ? 1 : 0.5,
                      background: "#222",
                      transition: "opacity 0.15s, border-color 0.15s",
                    }}
                  >
                    <img
                      src={url}
                      alt={`Thumbnail ${idx + 1}`}
                      loading="lazy"
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const arrowBtnStyle = {
  position: "absolute",
  top: "50%",
  transform: "translateY(-50%)",
  zIndex: 10,
  width: "44px",
  height: "44px",
  borderRadius: "50%",
  border: "1px solid rgba(255,255,255,0.2)",
  background: "rgba(0,0,0,0.5)",
  color: "#fff",
  fontSize: "28px",
  lineHeight: "1",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
