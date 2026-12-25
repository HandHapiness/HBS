import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";
import { formatMoney, getWholesalePrice } from "@/lib/wholesale";
import {
  getProductVariations,
  parseRetailPrice,
  formatCurrencyPrice,
} from "@/lib/productVariations";
import BuyNowCheckoutModal, { prefetchCheckoutSettings } from "@/components/BuyNowCheckoutModal";
import CartBasketIcon from "@/components/CartBasketIcon";
import { triggerFlyToCart } from "@/components/FlyToCartOverlay";

// Normalize URLs so ImageKit/domain/query differences never allow the main image back into the gallery
function normalizeImageKey(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  return raw
    .replace(/^https?:\/\/ik\.imagekit\.io\/[^/]+/i, "")
    .replace(/^https?:\/\/(?:www\.)?handmadebestseller\.com/i, "")
    .split("?")[0]
    .split("#")[0]
    .replace(/\/+$/, "")
    .toLowerCase();
}

// Keys we never display inside the gallery specifics panel
const HIDDEN_DETAIL_KEYS = new Set([
  "description",
  "product description",
  "product status",
  "option status",
  "continue selling when out of stock",
  "preorder",
  "image_url",
  "gallery",
]);

function formatDetailLabel(key) {
  return String(key || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export default function GalleryLightbox({ product, initialIndex = 0, onClose }) {
  const {
    openUnlockWholesale,
    toggleSaved,
    isInList,
    offerStatus,
    addToCart,
    addManyToCart,
    setCartDrawerOpen,
    isGuestCart,
  } = useCustomer();
  const { t, tLabel, formatUsd, formatWholesaleUsd, isDark } = useStorefront();

  // Strictly EXCLUDE the main image (product.image_url) from gallery images
  const images = useMemo(() => {
    if (!product) return [];
    const mainKey = normalizeImageKey(product.image_url);
    const seen = new Set();
    if (mainKey) seen.add(mainKey);
    const list = [];
    const rawGallery = Array.isArray(product.gallery) ? product.gallery : [];
    for (const url of rawGallery) {
      const clean = String(url || "").trim();
      if (!clean) continue;
      const key = normalizeImageKey(clean);
      if (key && !seen.has(key)) {
        seen.add(key);
        list.push(clean);
      }
    }
    return list;
  }, [product]);

  const variations = useMemo(() => getProductVariations(product), [product]);

  // Product specifics (explicitly excluding description and internal status flags)
  const specifics = useMemo(() => {
    if (!product) return [];
    const rows = [];
    if (product.sku) rows.push({ label: "SKU", value: String(product.sku) });
    if (product.brand) rows.push({ label: "Collection", value: String(product.brand) });
    if (variations.sizes.length > 0) {
      rows.push({
        label: "Sizes",
        value: variations.sizes.map((s) => s.abbr || s.label).join(", "),
      });
    }
    if (variations.colors.length > 0) {
      rows.push({
        label: "Colors",
        value: variations.colors.map((c) => c.name).join(", "),
      });
    }
    if (variations.hasPersonalization) {
      rows.push({ label: "Personalization", value: "Available" });
    }
    if (product.details && typeof product.details === "object") {
      for (const [k, v] of Object.entries(product.details)) {
        const normKey = String(k || "").trim().toLowerCase();
        if (!normKey || HIDDEN_DETAIL_KEYS.has(normKey)) continue;
        if (normKey.includes("description")) continue;
        const valStr = String(v ?? "").trim();
        if (!valStr || valStr.toLowerCase() === "no") continue;
        rows.push({ label: formatDetailLabel(k), value: valStr });
        if (rows.length >= 12) break;
      }
    }
    return rows;
  }, [product, variations]);

  const [cmsButtons, setCmsButtons] = useState({ buyNow: "Buy Now", wholesale: "Wholesale" });
  const [stripeEnabled, setStripeEnabled] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });

  // Order / variation builder state
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedQty, setSelectedQty] = useState(1);
  const [itemNote, setItemNote] = useState("");
  const [showNoteField, setShowNoteField] = useState(false);
  const [stagedItems, setStagedItems] = useState([]);
  const [buyNowOpen, setBuyNowOpen] = useState(false);
  const [buyNowItems, setBuyNowItems] = useState([]);
  const [actionError, setActionError] = useState("");
  const [addingToCart, setAddingToCart] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);

  const productDescription = useMemo(() => {
    if (!product) return "";
    const raw =
      product.description ||
      product.details?.description ||
      product.details?.["product description"] ||
      product.details?.["Product Description"] ||
      "";
    return String(raw).trim();
  }, [product]);

  const isLongDescription =
    productDescription.length > 75 || productDescription.includes("\n");

  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const clickTimerRef = useRef(null);
  const addedTimerRef = useRef(null);

  const isSaved = product ? isInList(product, "saved") : false;
  const isWatched = product ? isInList(product, "watchlist") : false;

  // Load CMS button labels & prefetch payment settings once (cached by browser)
  useEffect(() => {
    if (!product) return;
    prefetchCheckoutSettings();
    let cancelled = false;
    fetch("/api/admin/content")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        if (data.buttons) {
          setCmsButtons({
            buyNow: data.buttons.buyNow || "Buy Now",
            wholesale: data.buttons.wholesale || "Wholesale",
          });
        }
        if (typeof data.stripe?.enabled === "boolean") {
          setStripeEnabled(data.stripe.enabled);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [product]);

  // Lock background page scroll while gallery mode is open
  useEffect(() => {
    if (!product) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [product]);

  // Reset image index & order builder when switching/opening a product
  useEffect(() => {
    if (!product) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setActiveIdx(Math.min(initialIndex || 0, Math.max(0, images.length - 1)));
      setZoomed(false);
      setOrigin({ x: 50, y: 50 });

      const v = getProductVariations(product);
      setSelectedSize("");
      setSelectedColor("");
      setSelectedQty(1);
      setItemNote("");
      setShowNoteField(Boolean(v.hasPersonalization));
      setStagedItems([]);
      setBuyNowOpen(false);
      setActionError("");
      if (addedTimerRef.current) {
        clearTimeout(addedTimerRef.current);
        addedTimerRef.current = null;
      }
      setAddedToCart(false);
      setDescExpanded(false);
    });
    return () => {
      cancelled = true;
    };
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

  // Keyboard navigation (ignore when typing in note input)
  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") {
        if (e.key === "Escape") onClose?.();
        return;
      }
      if (e.key === "Escape") onClose?.();
      else if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product, images.length]);

  // Pricing calculations
  const activeSizeObj = useMemo(() => {
    if (!selectedSize || variations.sizes.length === 0) return null;
    return (
      variations.sizes.find(
        (s) => s.label === selectedSize || s.abbr === selectedSize
      ) || null
    );
  }, [selectedSize, variations.sizes]);

  const activeColorObj = useMemo(() => {
    if (!selectedColor || variations.colors.length === 0) return null;
    return variations.colors.find((c) => c.name === selectedColor) || null;
  }, [selectedColor, variations.colors]);

  const effectiveRetailRaw = activeSizeObj?.price || product?.price || "";
  const { currency: activeCurrency, value: activeRetailNum } = parseRetailPrice(effectiveRetailRaw);
  // Keep payload prices in base USD so cart & payment APIs convert cleanly
  const effectiveRetailUsd =
    activeRetailNum > 0 ? formatCurrencyPrice(activeRetailNum, activeCurrency) : effectiveRetailRaw;
  const effectiveRetailFormatted =
    activeRetailNum > 0 ? formatUsd(activeRetailNum) : formatUsd(effectiveRetailRaw);
  const effectiveWholesaleNum = activeRetailNum > 0 ? getWholesalePrice(activeRetailNum) : 0;
  const effectiveWholesaleFormatted =
    activeRetailNum > 0
      ? formatWholesaleUsd(activeRetailNum)
      : formatWholesaleUsd(effectiveRetailRaw || 0);

  const totals = useMemo(() => {
    if (stagedItems.length === 0) {
      return {
        variationCount: 0,
        totalUnits: selectedQty,
        retailTotal: Math.round(activeRetailNum * selectedQty * 100) / 100,
        wholesaleTotal: Math.round(effectiveWholesaleNum * selectedQty * 100) / 100,
        currency: activeCurrency || "$",
      };
    }
    let totalUnits = 0;
    let retailTotal = 0;
    let wholesaleTotal = 0;
    let currency = activeCurrency || "$";
    for (const item of stagedItems) {
      const q = Math.max(1, parseInt(item.qty, 10) || 1);
      const parsed = parseRetailPrice(item.price);
      if (parsed.currency) currency = parsed.currency;
      totalUnits += q;
      retailTotal += parsed.value * q;
      wholesaleTotal += getWholesalePrice(parsed.value) * q;
    }
    return {
      variationCount: stagedItems.length,
      totalUnits,
      retailTotal: Math.round(retailTotal * 100) / 100,
      wholesaleTotal: Math.round(wholesaleTotal * 100) / 100,
      currency,
    };
  }, [stagedItems, selectedQty, activeRetailNum, effectiveWholesaleNum, activeCurrency]);

  const buildPayload = () => {
    if (!product) return null;
    const cleanQty = Math.min(999, Math.max(1, parseInt(selectedQty, 10) || 1));
    return {
      ...product,
      price: effectiveRetailUsd || product.price,
      selectedSize: selectedSize || "",
      selectedColor: selectedColor || "",
      colorHex: activeColorObj?.hex || "",
      note: itemNote.trim(),
      qty: cleanQty,
    };
  };

  const makeStageKey = (p) =>
    `${String(p.selectedSize || "").trim().toLowerCase()}|${String(p.selectedColor || "").trim().toLowerCase()}|${String(p.note || "").trim().toLowerCase()}`;

  const handleStageVariation = () => {
    if (
      (variations.sizes.length > 0 && !selectedSize) ||
      (variations.colors.length > 0 && !selectedColor)
    ) {
      setActionError("Please select your preferred variation (size / color) and quantity first.");
      return;
    }
    setActionError("");
    const payload = buildPayload();
    if (!payload) return;
    const stageKey = makeStageKey(payload);
    setStagedItems((prev) => {
      const list = [...prev];
      const existingIdx = list.findIndex((it) => it._stageKey === stageKey);
      if (existingIdx !== -1) {
        list[existingIdx] = {
          ...list[existingIdx],
          qty: Math.min(999, (parseInt(list[existingIdx].qty, 10) || 1) + payload.qty),
          price: payload.price,
        };
      } else {
        list.push({ ...payload, _stageKey: stageKey });
      }
      return list;
    });
    triggerFlyToCart({
      imageUrl: product.image_url,
      badge: payload.qty > 1 ? `+${payload.qty}` : "+1",
    });
    setSelectedQty(1);
    setItemNote("");
  };

  const handleUpdateStagedQty = (stageKey, nextQty) => {
    setStagedItems((prev) =>
      nextQty <= 0
        ? prev.filter((it) => it._stageKey !== stageKey)
        : prev.map((it) =>
            it._stageKey === stageKey ? { ...it, qty: Math.min(999, nextQty) } : it
          )
    );
  };

  const getOrderItems = () => {
    if (stagedItems.length > 0) {
      return stagedItems.map(({ _stageKey, colorHex, ...clean }) => clean);
    }
    const single = buildPayload();
    if (!single) return [];
    const { colorHex, ...clean } = single;
    return [clean];
  };

  const handleBuyNow = () => {
    if (!product) return;
    if (stagedItems.length === 0) {
      const needsSize = variations.sizes.length > 0 && !selectedSize;
      const needsColor = variations.colors.length > 0 && !selectedColor;
      if (needsSize || needsColor) {
        setActionError(
          "Please choose the variation (size / color) and quantity you want before clicking Buy Now."
        );
        return;
      }
    }
    setActionError("");
    const itemsList = getOrderItems();
    if (itemsList.length === 0) return;
    setBuyNowItems(itemsList);
    setBuyNowOpen(true);
  };

  const handleAddToCart = async () => {
    if (!product || addingToCart) return;
    if (stagedItems.length === 0) {
      const needsSize = variations.sizes.length > 0 && !selectedSize;
      const needsColor = variations.colors.length > 0 && !selectedColor;
      if (needsSize || needsColor) {
        setActionError(
          "Please choose the variation (size / color) and quantity you want before adding to cart."
        );
        return;
      }
    }
    setActionError("");
    const itemsList = getOrderItems();
    if (itemsList.length === 0) return;

    setAddingToCart(true);
    try {
      const totalAdded = itemsList.reduce((sum, it) => sum + (parseInt(it.qty, 10) || 1), 0);
      if (itemsList.length === 1) {
        await addToCart(itemsList[0], itemsList[0].qty || 1);
      } else {
        await addManyToCart(itemsList);
      }
      triggerFlyToCart({
        imageUrl: product.image_url,
        badge: totalAdded > 1 ? `+${totalAdded}` : "+1",
      });
      if (stagedItems.length > 0) {
        setStagedItems([]);
      }
      setAddedToCart(true);
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
      addedTimerRef.current = setTimeout(() => setAddedToCart(false), 4000);
    } catch (err) {
      setActionError(err.message || "Could not add item to cart.");
    } finally {
      setAddingToCart(false);
    }
  };

  const handleUnlockWholesale = async () => {
    if (!product) return;
    const itemsList = getOrderItems();
    if (itemsList.length === 0) return;
    const payload = itemsList.length === 1 ? itemsList[0] : itemsList;
    onClose?.();
    await openUnlockWholesale(payload);
  };

  // Image zoom & swipe handlers
  const handleImageClick = (e) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
    clickTimerRef.current = setTimeout(() => {
      if (zoomed) {
        setZoomed(false);
        setOrigin({ x: 50, y: 50 });
      } else {
        setOrigin({ x, y });
        setZoomed(true);
      }
    }, 160);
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
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    if (zoomed || touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - (touchStartY.current ?? 0);
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const selectThumb = (idx) => {
    setActiveIdx(idx);
    setZoomed(false);
    setOrigin({ x: 50, y: 50 });
  };

  const hasVariationsOrNote =
    variations.sizes.length > 0 ||
    variations.colors.length > 0 ||
    variations.hasPersonalization ||
    showNoteField ||
    stagedItems.length > 0;

  return (
    <AnimatePresence>
      {product && (
        <motion.div
          className="gl-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        >
          <motion.div
            className={`gl-shell ${isDark ? "dark" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label={product.title}
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Sticky Header (Close button outside image stage) */}
            <div className="gl-mobile-topbar">
              <div className="gl-mobile-topbar-text">
                <div className="gl-mobile-title">{product.title}</div>
                {images.length > 0 && (
                  <div className="gl-mobile-counter">
                    {activeIdx + 1} / {images.length} {t("prod.gallery")}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="gl-close-btn"
                onClick={onClose}
                aria-label={t("prod.close")}
              >
                ×
              </button>
            </div>

            {/* LEFT COLUMN: Gallery Viewer (Main image strictly excluded) */}
            <div className="gl-media-col">
              <div
                className="gl-stage"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                {images.length > 0 ? (
                  <>
                    <div className="gl-counter-badge">
                      {activeIdx + 1} / {images.length}
                    </div>

                    <button
                      type="button"
                      className="gl-zoom-pill"
                      onClick={() => {
                        setZoomed((z) => !z);
                        if (zoomed) setOrigin({ x: 50, y: 50 });
                      }}
                    >
                      {zoomed ? "1×" : "Zoom"}
                    </button>

                    {images.length > 1 && (
                      <button
                        type="button"
                        className="gl-arrow gl-arrow-left"
                        onClick={(e) => {
                          e.stopPropagation();
                          goPrev();
                        }}
                        aria-label="Previous image"
                      >
                        ‹
                      </button>
                    )}

                    <AnimatePresence mode="wait">
                      <motion.div
                        key={images[activeIdx]}
                        className="gl-img-wrap"
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ duration: 0.18 }}
                        onClick={handleImageClick}
                        onDoubleClick={handleImageDoubleClick}
                        onMouseMove={handleMouseMove}
                        style={{ cursor: zoomed ? "zoom-out" : "zoom-in" }}
                      >
                        <img
                          src={images[activeIdx]}
                          alt={`${product.title} - gallery view ${activeIdx + 1}`}
                          draggable={false}
                          className="gl-main-img"
                          style={{
                            transform: zoomed ? "scale(2.2)" : "scale(1)",
                            transformOrigin: `${origin.x}% ${origin.y}%`,
                            transition: zoomed
                              ? "transform 0.12s ease-out"
                              : "transform 0.22s ease",
                          }}
                        />
                      </motion.div>
                    </AnimatePresence>

                    {images.length > 1 && (
                      <button
                        type="button"
                        className="gl-arrow gl-arrow-right"
                        onClick={(e) => {
                          e.stopPropagation();
                          goNext();
                        }}
                        aria-label="Next image"
                      >
                        ›
                      </button>
                    )}
                  </>
                ) : (
                  <div className="gl-empty-gallery">
                    <div className="gl-empty-icon">◇</div>
                    <div className="gl-empty-title">No extra gallery photos</div>
                    <div className="gl-empty-sub">
                      You can still select your options and order this item directly.
                    </div>
                  </div>
                )}
              </div>

              {/* Thumbnail Strip (ONLY non-main gallery images) */}
              {images.length > 1 && (
                <div className="gl-thumbs-bar">
                  <div className="gl-thumbs-scroll">
                    {images.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => selectThumb(idx)}
                        className={`gl-thumb-btn ${idx === activeIdx ? "active" : ""}`}
                        aria-label={`View gallery photo ${idx + 1}`}
                      >
                        <img
                          src={url}
                          alt={`Thumbnail ${idx + 1}`}
                          loading="lazy"
                          className="gl-thumb-img"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Product Details & Direct Ordering */}
            <div className="gl-info-col">
              {/* Desktop Header Bar (Close button cleanly outside image stage) */}
              <div className="gl-info-topbar">
                <span className="gl-eyebrow">
                  {product.brand || "Handmade Collection"}
                </span>
                <div className="gl-topbar-actions">
                  <button
                    type="button"
                    className={`gl-icon-btn ${isSaved ? "active-save" : ""}`}
                    onClick={() => toggleSaved(product, "saved")}
                    title={isSaved ? "Remove from Saved" : "Save product"}
                    aria-label={isSaved ? "Remove from Saved" : "Save product"}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill={isSaved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={`gl-icon-btn ${isWatched ? "active-watch" : ""}`}
                    onClick={() => toggleSaved(product, "watchlist")}
                    title={isWatched ? "Remove from Watchlist" : "Add to Watchlist"}
                    aria-label={isWatched ? "Remove from Watchlist" : "Add to Watchlist"}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill={isWatched ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="gl-close-btn gl-desktop-close"
                    onClick={onClose}
                    aria-label="Close gallery"
                  >
                    ×
                  </button>
                </div>
              </div>

              {/* Scrollable Details Body */}
              <div className="gl-info-scroll">
                <div className="gl-mobile-meta-row">
                  <span className="gl-eyebrow">{product.brand || "Handmade Collection"}</span>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      className={`gl-icon-btn ${isSaved ? "active-save" : ""}`}
                      onClick={() => toggleSaved(product, "saved")}
                      aria-label={isSaved ? "Remove from Saved" : "Save product"}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill={isSaved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className={`gl-icon-btn ${isWatched ? "active-watch" : ""}`}
                      onClick={() => toggleSaved(product, "watchlist")}
                      aria-label={isWatched ? "Remove from Watchlist" : "Add to Watchlist"}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill={isWatched ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                      </svg>
                    </button>
                  </div>
                </div>

                <h2 className="gl-title">{product.title}</h2>

                {/* Prices */}
                <div className="gl-price-row">
                  <span className="gl-price-retail">{effectiveRetailFormatted || product.price}</span>
                  {(effectiveRetailRaw || effectiveWholesaleNum > 0) && (
                    <span
                      className="gl-price-wholesale"
                      title={t("banner.wholesaleText", { amount: formatUsd(200) })}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                      {effectiveWholesaleFormatted} · {t("prod.wholesaleLockedNote", { amount: formatUsd(200) })}
                    </span>
                  )}
                </div>

                {/* Etsy-style Collapsible Description Preview */}
                {productDescription && (
                  <div className={`gl-desc-block ${descExpanded ? "is-expanded" : ""}`}>
                    <div
                      id="gl-product-description"
                      className={`gl-desc-text ${!descExpanded && isLongDescription ? "is-collapsed" : ""}`}
                    >
                      {productDescription}
                    </div>
                    {isLongDescription && (
                      <div className="gl-desc-toggle-wrap">
                        <button
                          type="button"
                          className="gl-desc-toggle-btn"
                          onClick={() => setDescExpanded((prev) => !prev)}
                          aria-expanded={descExpanded}
                          aria-controls="gl-product-description"
                        >
                          <span>
                            {descExpanded ? t("prod.showLess") : t("prod.readDescription")}
                          </span>
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{
                              transform: descExpanded ? "rotate(180deg)" : "rotate(0deg)",
                              transition: "transform 0.2s ease",
                            }}
                          >
                            <polyline points="6 9 12 15 18 9" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Specifics */}
                {specifics.length > 0 && (
                  <div className="gl-specifics-card">
                    <div className="gl-section-label">{t("prod.specifics")}</div>
                    <div className="gl-specifics-grid">
                      {specifics.map((row) => (
                        <div key={row.label} className="gl-spec-item">
                          <span className="gl-spec-key">{row.label}</span>
                          <span className="gl-spec-val">{row.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sizes */}
                {variations.sizes.length > 0 && (
                  <div className="gl-field-block">
                    <div className="gl-section-label">
                      {t("prod.size")}{selectedSize ? `: ${selectedSize}` : ""}
                    </div>
                    <div className="gl-sizes-wrap">
                      {variations.sizes.map((s) => {
                        const label = s.label || s.abbr;
                        const active = selectedSize === label || selectedSize === s.abbr;
                        const hasPriceDiff =
                          s.price &&
                          variations.sizes.some((x) => x.price !== variations.sizes[0].price);
                        return (
                          <button
                            key={label}
                            type="button"
                            onClick={() => setSelectedSize(label)}
                            className={`gl-size-btn ${active ? "active" : ""}`}
                          >
                            <span>{s.abbr || label}</span>
                            {hasPriceDiff && <span className="gl-size-price">{formatUsd(s.price)}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Colors */}
                {variations.colors.length > 0 && (
                  <div className="gl-field-block">
                    <div className="gl-section-label">
                      {t("prod.color")}{selectedColor ? `: ${selectedColor}` : ""}
                    </div>
                    <div className="gl-colors-wrap">
                      {variations.colors.map((c) => {
                        const active = selectedColor === c.name;
                        return (
                          <button
                            key={c.name}
                            type="button"
                            onClick={() => setSelectedColor(c.name)}
                            title={c.name}
                            aria-label={`Color ${c.name}`}
                            className={`gl-color-swatch ${active ? "active" : ""}`}
                            style={{ background: c.hex || "#888" }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Personalization / Color Note */}
                <div className="gl-field-block">
                  {variations.hasPersonalization || showNoteField ? (
                    <>
                      <div className="gl-section-label">
                        {variations.hasPersonalization ? "Personalization / Color Note" : "Order Note (optional)"}
                      </div>
                      <input
                        type="text"
                        value={itemNote}
                        onChange={(e) => setItemNote(e.target.value)}
                        placeholder={
                          variations.personalizationPrompt ||
                          t("prod.notePlaceholder")
                        }
                        maxLength={220}
                        className="gl-note-input"
                      />
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowNoteField(true)}
                      className="gl-add-note-link"
                    >
                      + {t("prod.notePlaceholder").replace("...", "")}
                    </button>
                  )}
                </div>

                {/* Quantity & + Add variation */}
                <div className="gl-qty-row">
                  <div className="gl-qty-control">
                    <button
                      type="button"
                      onClick={() => setSelectedQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="gl-qty-btn"
                    >
                      −
                    </button>
                    <span className="gl-qty-val">{selectedQty}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        setSelectedQty((q) => Math.min(999, q + 1));
                        triggerFlyToCart({
                          imageUrl: product?.image_url,
                          sourceEl: e.currentTarget,
                          badge: "+1",
                        });
                      }}
                      aria-label="Increase quantity"
                      className="gl-qty-btn"
                    >
                      +
                    </button>
                  </div>

                  {hasVariationsOrNote && (
                    <button
                      type="button"
                      onClick={handleStageVariation}
                      className="gl-stage-btn"
                    >
                      + {t("prod.addVariation")}{selectedQty > 1 ? ` (×${selectedQty})` : ""}
                    </button>
                  )}
                </div>

                {/* Temporarily Saved Multi-Variations */}
                {stagedItems.length > 0 && (
                  <div className="gl-staged-card">
                    <div className="gl-staged-head">
                      <span>
                        {t("prod.variants")} ({totals.variationCount} · {totals.totalUnits} {t("prod.qty")})
                      </span>
                      <button
                        type="button"
                        onClick={() => setStagedItems([])}
                        className="gl-clear-btn"
                      >
                        {t("cart.clearCart")}
                      </button>
                    </div>
                    {stagedItems.map((it) => {
                      const rp = parseRetailPrice(it.price);
                      const rowTotal = rp.value * (parseInt(it.qty, 10) || 1);
                      return (
                        <div key={it._stageKey} className="gl-staged-row">
                          <div className="gl-staged-meta">
                            {it.colorHex && (
                              <span
                                className="gl-mini-swatch"
                                style={{ background: it.colorHex }}
                              />
                            )}
                            <span className="gl-staged-name">
                              {[it.selectedSize, it.selectedColor].filter(Boolean).join(" · ") || t("prod.standard")}
                            </span>
                            {it.note && <span className="gl-staged-note">{it.note}</span>}
                          </div>
                          <div className="gl-staged-actions">
                            <div className="gl-mini-stepper">
                              <button
                                type="button"
                                onClick={() => handleUpdateStagedQty(it._stageKey, (parseInt(it.qty, 10) || 1) - 1)}
                                aria-label="Decrease staged quantity"
                              >
                                −
                              </button>
                              <span>{it.qty}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  handleUpdateStagedQty(it._stageKey, (parseInt(it.qty, 10) || 1) + 1);
                                  triggerFlyToCart({
                                    imageUrl: product?.image_url,
                                    sourceEl: e.currentTarget,
                                    badge: "+1",
                                  });
                                }}
                                aria-label="Increase staged quantity"
                              >
                                +
                              </button>
                            </div>
                            {rowTotal > 0 && (
                              <span className="gl-staged-price">
                                {formatUsd(rowTotal)}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setStagedItems((prev) =>
                                  prev.filter((row) => row._stageKey !== it._stageKey)
                                )
                              }
                              className="gl-remove-row"
                              aria-label={t("cart.remove")}
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {totals.retailTotal > 0 && (
                      <div className="gl-staged-total">
                        <span>
                          {t("prod.retailPrice")}: <strong>{formatUsd(totals.retailTotal)}</strong>
                        </span>
                        <span className="gl-staged-wholesale-lbl">
                          {t("prod.wholesale")}: <strong>{formatUsd(totals.wholesaleTotal)}</strong>
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {actionError && <div className="gl-error-box">{actionError}</div>}
                {addedToCart && !actionError && (
                  <div className="gl-added-box">
                    <span>✓ {isGuestCart ? t("prod.savedFor2h") : t("prod.addedToCart")}</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        setCartDrawerOpen(true);
                      }}
                      className="gl-view-cart-btn"
                    >
                      {t("nav.cart")} →
                    </button>
                  </div>
                )}
              </div>

              {/* Sticky Bottom Order Actions */}
              <div className="gl-cta-footer">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={addingToCart}
                  className={`gl-btn-cart ${addedToCart ? "is-added" : ""}`}
                >
                  <CartBasketIcon size={15} strokeWidth={2.2} />
                  <span>
                    {addedToCart
                      ? t("prod.addedToCart")
                      : totals.totalUnits > 1
                      ? `${t("prod.addToCart")} (${totals.totalUnits})`
                      : t("prod.addToCart")}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="gl-btn-buy"
                >
                  {totals.totalUnits > 1
                    ? `${tLabel(cmsButtons.buyNow)} (${totals.totalUnits})`
                    : tLabel(cmsButtons.buyNow)}
                </button>
                <button
                  type="button"
                  onClick={handleUnlockWholesale}
                  title={
                    offerStatus?.isPromoActive
                      ? `Unlock 50% off wholesale (${formatUsd(offerStatus.minOrder)} min)`
                      : `Wholesale 50% off (${formatUsd(offerStatus?.minOrder || 100)} min order)`
                  }
                  className="gl-btn-wholesale"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                  </svg>
                  <span>
                    {totals.wholesaleTotal > 0
                      ? `${t("prod.unlock50")} (${formatUsd(totals.wholesaleTotal)})${totals.totalUnits > 1 ? ` · ${totals.totalUnits}` : ""}`
                      : t("prod.unlock50")}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>

          <BuyNowCheckoutModal
            open={buyNowOpen}
            items={buyNowItems}
            onClose={() => setBuyNowOpen(false)}
            fallbackStripeEnabled={stripeEnabled}
          />

          <style>{`
            .gl-backdrop {
              position: fixed;
              inset: 0;
              z-index: 2000;
              background: rgba(10, 10, 12, 0.86);
              backdrop-filter: blur(22px);
              -webkit-backdrop-filter: blur(22px);
              display: flex;
              align-items: center;
              justify-content: center;
              padding: 20px;
              font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            }
            .gl-shell {
              width: min(1160px, 95vw);
              height: min(86vh, 800px);
              background: #fbfaf8;
              border-radius: 24px;
              overflow: hidden;
              display: grid;
              grid-template-columns: minmax(0, 1.32fr) minmax(360px, 0.9fr);
              box-shadow: 0 32px 80px rgba(0, 0, 0, 0.45);
              border: 1px solid rgba(255, 255, 255, 0.14);
            }
            .gl-mobile-topbar {
              display: none;
            }
            .gl-media-col {
              background: #121214;
              display: flex;
              flex-direction: column;
              min-height: 0;
              min-width: 0;
            }
            .gl-stage {
              flex: 1;
              min-height: 0;
              position: relative;
              display: flex;
              align-items: center;
              justify-content: center;
              padding: 20px;
              overflow: hidden;
            }
            .gl-img-wrap {
              width: 100%;
              height: 100%;
              display: flex;
              align-items: center;
              justify-content: center;
              overflow: hidden;
              border-radius: 14px;
            }
            .gl-main-img {
              max-width: 100%;
              max-height: 100%;
              object-fit: contain;
              display: block;
              border-radius: 12px;
              user-select: none;
            }
            .gl-counter-badge {
              position: absolute;
              top: 14px;
              left: 14px;
              z-index: 6;
              background: rgba(0, 0, 0, 0.62);
              color: #fff;
              font-size: 11.5px;
              font-weight: 600;
              padding: 5px 10px;
              border-radius: 999px;
              letter-spacing: 0.03em;
            }
            .gl-zoom-pill {
              position: absolute;
              top: 14px;
              right: 14px;
              z-index: 6;
              background: rgba(0, 0, 0, 0.62);
              border: 1px solid rgba(255, 255, 255, 0.18);
              color: #fff;
              font-size: 11.5px;
              font-weight: 600;
              padding: 5px 11px;
              border-radius: 999px;
              cursor: pointer;
            }
            .gl-arrow {
              position: absolute;
              top: 50%;
              transform: translateY(-50%);
              z-index: 8;
              width: 42px;
              height: 42px;
              border-radius: 50%;
              border: 1px solid rgba(255, 255, 255, 0.2);
              background: rgba(0, 0, 0, 0.56);
              color: #fff;
              font-size: 26px;
              line-height: 1;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            .gl-arrow-left { left: 14px; }
            .gl-arrow-right { right: 14px; }
            .gl-empty-gallery {
              text-align: center;
              color: rgba(255, 255, 255, 0.72);
              padding: 32px;
              max-width: 280px;
            }
            .gl-empty-icon {
              font-size: 28px;
              opacity: 0.45;
              margin-bottom: 10px;
            }
            .gl-empty-title {
              font-size: 15px;
              font-weight: 600;
              color: #fff;
              margin-bottom: 6px;
            }
            .gl-empty-sub {
              font-size: 12.5px;
              line-height: 1.5;
              color: rgba(255, 255, 255, 0.62);
            }
            .gl-thumbs-bar {
              border-top: 1px solid rgba(255, 255, 255, 0.08);
              padding: 12px 16px 14px;
              display: flex;
              justify-content: center;
              background: #0d0d0f;
            }
            .gl-thumbs-scroll {
              display: flex;
              gap: 8px;
              overflow-x: auto;
              -webkit-overflow-scrolling: touch;
              max-width: 100%;
              scrollbar-width: none;
              padding-bottom: 2px;
            }
            .gl-thumbs-scroll::-webkit-scrollbar { display: none; }
            .gl-thumb-btn {
              flex-shrink: 0;
              width: 56px;
              height: 56px;
              padding: 0;
              border-radius: 10px;
              overflow: hidden;
              cursor: pointer;
              border: 2px solid transparent;
              opacity: 0.5;
              background: #222;
              transition: opacity 0.15s, border-color 0.15s;
            }
            .gl-thumb-btn.active {
              border-color: #fff;
              opacity: 1;
            }
            .gl-thumb-img {
              width: 100%;
              height: 100%;
              object-fit: cover;
              display: block;
            }
            .gl-info-col {
              display: flex;
              flex-direction: column;
              min-height: 0;
              min-width: 0;
              background: #fbfaf8;
              color: #111;
            }
            .gl-info-topbar {
              display: flex;
              align-items: center;
              justify-content: space-between;
              padding: 16px 20px 12px;
              border-bottom: 1px solid rgba(0, 0, 0, 0.07);
              flex-shrink: 0;
            }
            .gl-eyebrow {
              font-size: 11px;
              font-weight: 700;
              letter-spacing: 0.08em;
              text-transform: uppercase;
              color: #6b5546;
            }
            .gl-topbar-actions {
              display: flex;
              align-items: center;
              gap: 8px;
            }
            .gl-icon-btn {
              width: 34px;
              height: 34px;
              border-radius: 50%;
              border: 1px solid rgba(0, 0, 0, 0.1);
              background: #fff;
              color: #333;
              display: flex;
              align-items: center;
              justify-content: center;
              cursor: pointer;
            }
            .gl-icon-btn.active-save {
              color: #dc2626;
              border-color: rgba(220, 38, 38, 0.35);
              background: #fef2f2;
            }
            .gl-icon-btn.active-watch {
              color: #3b2314;
              border-color: rgba(59, 35, 20, 0.35);
              background: #fdf6ee;
            }
            .gl-close-btn {
              width: 36px;
              height: 36px;
              border-radius: 50%;
              border: 1px solid rgba(0, 0, 0, 0.12);
              background: #fff;
              color: #111;
              font-size: 22px;
              line-height: 1;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
              flex-shrink: 0;
            }
            .gl-mobile-meta-row {
              display: none;
            }
            .gl-info-scroll {
              flex: 1;
              overflow-y: auto;
              -webkit-overflow-scrolling: touch;
              padding: 18px 22px 20px;
              display: flex;
              flex-direction: column;
              gap: 16px;
            }
            .gl-title {
              margin: 0;
              font-size: 20px;
              font-weight: 700;
              line-height: 1.28;
              color: #111;
            }
            .gl-price-row {
              display: flex;
              align-items: center;
              flex-wrap: wrap;
              gap: 10px;
            }
            .gl-price-retail {
              font-size: 22px;
              font-weight: 800;
              color: #111;
            }
            .gl-price-wholesale {
              display: inline-flex;
              align-items: center;
              gap: 5px;
              font-size: 13px;
              font-weight: 600;
              color: #6b5546;
              background: rgba(107, 85, 70, 0.09);
              padding: 4px 10px;
              border-radius: 999px;
            }
            .gl-desc-block {
              display: flex;
              flex-direction: column;
              gap: 6px;
            }
            .gl-desc-text {
              font-size: 13.5px;
              line-height: 1.55;
              color: #3f3a36;
              white-space: pre-line;
              word-break: break-word;
            }
            .gl-desc-text.is-collapsed {
              max-height: calc(1.55em * 2);
              overflow: hidden;
              -webkit-mask-image: linear-gradient(
                to bottom,
                #000 0%,
                #000 44%,
                rgba(0, 0, 0, 0.34) 68%,
                rgba(0, 0, 0, 0.14) 100%
              );
              mask-image: linear-gradient(
                to bottom,
                #000 0%,
                #000 44%,
                rgba(0, 0, 0, 0.34) 68%,
                rgba(0, 0, 0, 0.14) 100%
              );
            }
            .gl-desc-toggle-wrap {
              display: flex;
              justify-content: center;
            }
            .gl-desc-toggle-btn {
              display: inline-flex;
              align-items: center;
              gap: 5px;
              padding: 6px 14px;
              border-radius: 999px;
              border: 1px solid rgba(59, 35, 20, 0.14);
              background: transparent;
              color: #222;
              font-size: 12.5px;
              font-weight: 700;
              cursor: pointer;
              transition: background 0.16s ease, border-color 0.16s ease;
            }
            .gl-desc-toggle-btn:hover {
              background: rgba(59, 35, 20, 0.06);
              border-color: rgba(59, 35, 20, 0.25);
            }
            .gl-specifics-card {
              background: #fff;
              border: 1px solid rgba(0, 0, 0, 0.07);
              border-radius: 14px;
              padding: 12px 14px;
            }
            .gl-section-label {
              font-size: 11px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.06em;
              color: #666;
              margin-bottom: 8px;
            }
            .gl-specifics-grid {
              display: grid;
              grid-template-columns: repeat(2, minmax(0, 1fr));
              gap: 8px 12px;
            }
            .gl-spec-item {
              display: flex;
              flex-direction: column;
              gap: 1px;
              min-width: 0;
            }
            .gl-spec-key {
              font-size: 10.5px;
              color: #888;
            }
            .gl-spec-val {
              font-size: 12px;
              font-weight: 600;
              color: #222;
              word-break: break-word;
            }
            .gl-field-block {
              display: flex;
              flex-direction: column;
            }
            .gl-sizes-wrap {
              display: flex;
              flex-wrap: wrap;
              gap: 7px;
            }
            .gl-size-btn {
              border: 1px solid rgba(0, 0, 0, 0.14);
              background: #fff;
              color: #222;
              border-radius: 10px;
              padding: 8px 12px;
              min-height: 38px;
              font-size: 12.5px;
              font-weight: 600;
              cursor: pointer;
              display: inline-flex;
              align-items: center;
              gap: 5px;
            }
            .gl-size-btn.active {
              border-color: #111;
              background: #111;
              color: #fff;
            }
            .gl-size-price {
              font-size: 11px;
              opacity: 0.78;
            }
            .gl-colors-wrap {
              display: flex;
              flex-wrap: wrap;
              gap: 9px;
            }
            .gl-color-swatch {
              width: 30px;
              height: 30px;
              border-radius: 50%;
              border: 1px solid rgba(0, 0, 0, 0.25);
              cursor: pointer;
              padding: 0;
            }
            .gl-color-swatch.active {
              border: 2.5px solid #111;
              box-shadow: 0 0 0 2.5px #fff inset, 0 2px 8px rgba(0, 0, 0, 0.2);
            }
            .gl-note-input {
              width: 100%;
              box-sizing: border-box;
              padding: 10px 12px;
              border-radius: 10px;
              border: 1px solid rgba(0, 0, 0, 0.16);
              background: #fff;
              color: #111;
              font-size: 13px;
              outline: none;
            }
            .gl-add-note-link {
              align-self: flex-start;
              border: none;
              background: transparent;
              color: #6b5546;
              font-size: 12.5px;
              font-weight: 600;
              cursor: pointer;
              padding: 2px 0;
            }
            .gl-qty-row {
              display: flex;
              align-items: center;
              flex-wrap: wrap;
              gap: 10px;
            }
            .gl-qty-control {
              display: inline-flex;
              align-items: center;
              background: #eceae6;
              border-radius: 10px;
              padding: 3px;
            }
            .gl-qty-btn {
              width: 36px;
              height: 34px;
              border: none;
              border-radius: 8px;
              background: #fff;
              color: #111;
              font-size: 18px;
              font-weight: 600;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            .gl-qty-val {
              min-width: 34px;
              text-align: center;
              font-size: 14px;
              font-weight: 700;
              color: #111;
            }
            .gl-stage-btn {
              flex: 1;
              min-width: 145px;
              height: 40px;
              border-radius: 10px;
              border: 1px solid rgba(59, 35, 20, 0.28);
              background: rgba(59, 35, 20, 0.08);
              color: #3b2314;
              font-size: 12.5px;
              font-weight: 700;
              cursor: pointer;
              padding: 0 12px;
            }
            .gl-staged-card {
              background: #fff;
              border: 1px solid rgba(0, 0, 0, 0.09);
              border-radius: 12px;
              padding: 10px 12px;
              display: flex;
              flex-direction: column;
              gap: 7px;
            }
            .gl-staged-head {
              display: flex;
              align-items: center;
              justify-content: space-between;
              font-size: 11.5px;
              font-weight: 700;
              color: #3b2314;
            }
            .gl-clear-btn {
              border: none;
              background: transparent;
              color: #dc2626;
              font-size: 11.5px;
              font-weight: 600;
              cursor: pointer;
            }
            .gl-staged-row {
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 8px;
              background: #f8f7f4;
              border-radius: 8px;
              padding: 6px 8px;
              font-size: 12px;
            }
            .gl-staged-meta {
              display: flex;
              align-items: center;
              gap: 6px;
              min-width: 0;
              flex: 1;
              flex-wrap: wrap;
            }
            .gl-mini-swatch {
              width: 12px;
              height: 12px;
              border-radius: 50%;
              border: 1px solid rgba(0, 0, 0, 0.28);
              flex-shrink: 0;
            }
            .gl-staged-name {
              font-weight: 600;
              color: #111;
            }
            .gl-staged-note {
              font-size: 10.5px;
              color: #6b5546;
              background: #fff7ed;
              border: 1px solid rgba(59, 35, 20, 0.14);
              padding: 1px 6px;
              border-radius: 5px;
            }
            .gl-staged-actions {
              display: flex;
              align-items: center;
              gap: 6px;
              flex-shrink: 0;
            }
            .gl-mini-stepper {
              display: inline-flex;
              align-items: center;
              background: #e9e6e0;
              border-radius: 7px;
              padding: 1px;
            }
            .gl-mini-stepper button {
              width: 24px;
              height: 22px;
              border: none;
              border-radius: 6px;
              background: #fff;
              color: #111;
              font-weight: 700;
              cursor: pointer;
            }
            .gl-mini-stepper span {
              min-width: 20px;
              text-align: center;
              font-size: 11.5px;
              font-weight: 700;
            }
            .gl-staged-price {
              font-size: 11.5px;
              font-weight: 600;
              color: #333;
            }
            .gl-remove-row {
              border: none;
              background: transparent;
              color: #999;
              font-size: 16px;
              cursor: pointer;
              line-height: 1;
              padding: 0 2px;
            }
            .gl-staged-total {
              display: flex;
              justify-content: space-between;
              padding-top: 6px;
              border-top: 1px solid rgba(0, 0, 0, 0.08);
              font-size: 12px;
              color: #444;
            }
            .gl-error-box {
              background: #fef2f2;
              border: 1px solid #fecaca;
              color: #b91c1c;
              border-radius: 10px;
              padding: 9px 12px;
              font-size: 12.5px;
              font-weight: 500;
            }
            .gl-added-box {
              background: #f0fdf4;
              border: 1px solid #86efac;
              color: #166534;
              border-radius: 10px;
              padding: 9px 12px;
              font-size: 12.5px;
              font-weight: 600;
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 10px;
            }
            .gl-view-cart-btn {
              border: none;
              border-radius: 8px;
              background: #15803d;
              color: #fff;
              font-size: 11.5px;
              font-weight: 700;
              padding: 5px 10px;
              cursor: pointer;
              white-space: nowrap;
            }
            .gl-cta-footer {
              padding: 12px 20px 16px;
              border-top: 1px solid rgba(0, 0, 0, 0.08);
              background: #fff;
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 8px;
              flex-shrink: 0;
            }
            .gl-btn-cart {
              height: 44px;
              border-radius: 12px;
              border: 1.5px solid #3b2314;
              background: #f8f3ed;
              color: #3b2314;
              font-size: 13px;
              font-weight: 700;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 6px;
              transition: background 0.18s ease, color 0.18s ease;
            }
            .gl-btn-cart.is-added {
              background: #15803d;
              border-color: #15803d;
              color: #fff;
            }
            .gl-btn-cart:disabled { opacity: 0.65; cursor: not-allowed; }
            .gl-btn-buy {
              height: 44px;
              border-radius: 12px;
              border: none;
              background: #111;
              color: #fff;
              font-size: 13.5px;
              font-weight: 700;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 6px;
            }
            .gl-btn-buy:disabled { opacity: 0.65; cursor: not-allowed; }
            .gl-btn-wholesale {
              grid-column: 1 / -1;
              height: 42px;
              border-radius: 12px;
              border: none;
              background: #3b2314;
              color: #f8f3ed;
              font-size: 12.5px;
              font-weight: 700;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 6px;
            }

            /* Mobile Responsive Sheet (<= 900px) */
            @media (max-width: 900px) {
              .gl-backdrop {
                padding: 0;
                align-items: stretch;
              }
              .gl-shell {
                width: 100vw;
                height: 100dvh;
                max-height: 100dvh;
                border-radius: 0;
                border: none;
                display: flex;
                flex-direction: column;
                overflow-y: auto;
                -webkit-overflow-scrolling: touch;
              }
              .gl-mobile-topbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                position: sticky;
                top: 0;
                z-index: 30;
                padding: 12px 14px;
                background: rgba(251, 250, 248, 0.96);
                backdrop-filter: blur(16px);
                -webkit-backdrop-filter: blur(16px);
                border-bottom: 1px solid rgba(0, 0, 0, 0.08);
                flex-shrink: 0;
              }
              .gl-mobile-topbar-text {
                min-width: 0;
                flex: 1;
              }
              .gl-mobile-title {
                font-size: 13.5px;
                font-weight: 700;
                color: #111;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
              }
              .gl-mobile-counter {
                font-size: 11px;
                color: #777;
                margin-top: 1px;
              }
              .gl-info-topbar {
                display: none;
              }
              .gl-mobile-meta-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
              }
              .gl-media-col {
                flex-shrink: 0;
              }
              .gl-stage {
                height: min(46vh, 380px);
                flex: none;
                padding: 12px;
              }
              .gl-arrow {
                width: 36px;
                height: 36px;
                font-size: 22px;
              }
              .gl-arrow-left { left: 8px; }
              .gl-arrow-right { right: 8px; }
              .gl-thumbs-bar {
                padding: 10px 12px 12px;
              }
              .gl-thumb-btn {
                width: 50px;
                height: 50px;
              }
              .gl-info-col {
                flex: 1;
                overflow: visible;
                min-height: auto;
              }
              .gl-info-scroll {
                overflow: visible;
                padding: 16px 16px 20px;
                gap: 14px;
              }
              .gl-title {
                font-size: 18px;
              }
              .gl-price-retail {
                font-size: 20px;
              }
              .gl-cta-footer {
                position: sticky;
                bottom: 0;
                z-index: 25;
                padding: 12px 14px calc(12px + env(safe-area-inset-bottom, 0px));
                box-shadow: 0 -8px 24px rgba(0, 0, 0, 0.08);
              }
              .gl-btn-buy,
              .gl-btn-wholesale {
                height: 46px;
                font-size: 13px;
              }
            }

            .gl-staged-wholesale-lbl {
              color: #3b2314;
            }

            /* Dark Mode Support (preserves #3b2314 / #d6b89c branded colors) */
            .gl-shell.dark {
              background: #141418;
              border-color: rgba(255, 255, 255, 0.12);
            }
            .gl-shell.dark .gl-info-col {
              background: #141418;
              color: #f5f5f4;
            }
            .gl-shell.dark .gl-info-topbar,
            .gl-shell.dark .gl-cta-footer,
            .gl-shell.dark .gl-mobile-topbar {
              background: #18181e;
              border-color: rgba(255, 255, 255, 0.09);
            }
            .gl-shell.dark .gl-eyebrow,
            .gl-shell.dark .gl-add-note-link {
              color: #d6b89c;
            }
            .gl-shell.dark .gl-title,
            .gl-shell.dark .gl-price-retail,
            .gl-shell.dark .gl-mobile-title,
            .gl-shell.dark .gl-qty-val,
            .gl-shell.dark .gl-staged-name,
            .gl-shell.dark .gl-staged-price,
            .gl-shell.dark .gl-spec-val {
              color: #f5f5f4;
            }
            .gl-shell.dark .gl-section-label,
            .gl-shell.dark .gl-spec-key,
            .gl-shell.dark .gl-mobile-counter,
            .gl-shell.dark .gl-staged-total {
              color: #a1a1aa;
            }
            .gl-shell.dark .gl-price-wholesale {
              color: #e9d5c0;
              background: rgba(214, 184, 156, 0.14);
            }
            .gl-shell.dark .gl-desc-text {
              color: #d4d4d8;
            }
            .gl-shell.dark .gl-desc-toggle-btn {
              color: #f5f5f4;
              border-color: rgba(214, 184, 156, 0.28);
            }
            .gl-shell.dark .gl-desc-toggle-btn:hover {
              background: rgba(214, 184, 156, 0.12);
              border-color: rgba(214, 184, 156, 0.42);
            }
            .gl-shell.dark .gl-specifics-card,
            .gl-shell.dark .gl-staged-card {
              background: #1c1c23;
              border-color: rgba(255, 255, 255, 0.09);
            }
            .gl-shell.dark .gl-staged-row {
              background: #23232c;
            }
            .gl-shell.dark .gl-staged-head,
            .gl-shell.dark .gl-staged-wholesale-lbl {
              color: #d6b89c;
            }
            .gl-shell.dark .gl-staged-note {
              background: rgba(59, 35, 20, 0.35);
              color: #e9d5c0;
              border-color: rgba(214, 184, 156, 0.25);
            }
            .gl-shell.dark .gl-icon-btn,
            .gl-shell.dark .gl-close-btn,
            .gl-shell.dark .gl-size-btn,
            .gl-shell.dark .gl-note-input,
            .gl-shell.dark .gl-qty-btn,
            .gl-shell.dark .gl-mini-stepper button {
              background: #22222a;
              color: #f5f5f4;
              border-color: rgba(255, 255, 255, 0.14);
            }
            .gl-shell.dark .gl-size-btn.active {
              background: #f5f5f4;
              color: #111115;
              border-color: #f5f5f4;
            }
            .gl-shell.dark .gl-qty-control,
            .gl-shell.dark .gl-mini-stepper {
              background: #2a2a34;
            }
            .gl-shell.dark .gl-stage-btn {
              background: rgba(59, 35, 20, 0.35);
              border-color: rgba(214, 184, 156, 0.32);
              color: #f3e4d4;
            }
            .gl-shell.dark .gl-btn-cart {
              background: rgba(59, 35, 20, 0.45);
              border-color: rgba(214, 184, 156, 0.42);
              color: #f8f3ed;
            }
            .gl-shell.dark .gl-btn-cart.is-added {
              background: #15803d;
              border-color: #16a34a;
              color: #fff;
            }
            .gl-shell.dark .gl-added-box {
              background: rgba(22, 163, 74, 0.18);
              border-color: rgba(74, 222, 128, 0.35);
              color: #86efac;
            }
            .gl-shell.dark .gl-btn-buy {
              background: #f5f5f4;
              color: #111115;
            }
            .gl-shell.dark .gl-color-swatch.active {
              border-color: #f5f5f4;
              box-shadow: 0 0 0 2.5px #141418 inset, 0 2px 8px rgba(0, 0, 0, 0.5);
            }
          `}</style>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
