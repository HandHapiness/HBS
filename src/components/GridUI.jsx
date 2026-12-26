import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CONFIG } from "./grid/gridConfig";
import { rigState } from "./grid/gridState";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";
import { getWholesalePrice } from "@/lib/wholesale";
import {
  getProductVariations,
  parseRetailPrice,
} from "@/lib/productVariations";
import { parseSlot } from "@/lib/layoutConfig";
import BuyNowCheckoutModal, { prefetchCheckoutSettings } from "@/components/BuyNowCheckoutModal";
import CartBasketIcon from "@/components/CartBasketIcon";
import { triggerFlyToCart } from "@/components/FlyToCartOverlay";
import { SMART_COLLECTION_NAMES, SECTION_IDX } from "@/lib/smartCollections";
// 1. THE PHYSICS
// High stiffness, moderate damping = "Snappy but smooth" (Apple feel)
const islandTransition = {
  type: "spring",
  stiffness: 500,
  damping: 30,
  mass: 1,
};

export function UnifiedControlBar({
  currentCollection,
  onSwitch,
  setZoomTrigger,
  isZoomedIn,
  hasActiveSelection,
  activeProductData,
  nikeFilter,
  onFilterChange,
  slot = "bottom-center",
  initialCmsConfig = null,
  recommendedKeywords = [],
  hasRecommendedMatches = false,
  onAddRecommendedQuery = null,
  onClearRecommendedQuery = null,
}) {
  const slotInfo = parseSlot(slot, "bottom-center");
  const isTopSlot = slotInfo.edge === "top";
  const isLeftSlot = slotInfo.align === "left";
  const isRightSlot = slotInfo.align === "right";
  const defaultCmsConfig = {
    buttons: {
      buyNow: "Buy Now",
      wholesale: "Wholesale",
      description: "Description",
      gallery: "Gallery",
      contact: "Contact Us"
    },
    collections: [
      { name: "Footwear" },
      { name: "Bags & Backpacks" },
      { name: "Baskets & Decor" },
      { name: "All Products" }
    ],
    stripe: {
      enabled: false,
      currency: "usd"
    },
    wholesale: {
      minOrder: 100,
      standardMinOrder: 100,
      showFaireLink: false,
    },
  };
  const [fetchedCmsConfig, setFetchedCmsConfig] = useState(defaultCmsConfig);
  const cmsConfig =
    initialCmsConfig && initialCmsConfig.buttons ? initialCmsConfig : fetchedCmsConfig;

  const [buyNowOpen, setBuyNowOpen] = useState(false);
  const [buyNowItems, setBuyNowItems] = useState([]);
  const [variationError, setVariationError] = useState("");
  const [addingToCart, setAddingToCart] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const [recInput, setRecInput] = useState("");
  const addedTimerRef = useRef(null);
  const {
    openUnlockWholesale,
    toggleSaved,
    isInList,
    addToCart,
    addManyToCart,
    setCartDrawerOpen,
    isGuestCart,
  } = useCustomer();
  const { isDark, t, tLabel, formatUsd, formatWholesaleUsd } = useStorefront();
  const isSaved = isInList(activeProductData, "saved");
  const isWatched = isInList(activeProductData, "watchlist");

  // Fetch CMS Configs only when not supplied by parent SSR/ShoeGrid
  useEffect(() => {
    if (initialCmsConfig && initialCmsConfig.buttons) return;
    let cancelled = false;
    fetch("/api/admin/content")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data && data.buttons) {
          setFetchedCmsConfig(data);
        }
      })
      .catch((err) => console.error("CMS load error:", err));
    return () => {
      cancelled = true;
    };
  }, [initialCmsConfig]);

  const collections = React.useMemo(() => {
    const cmsNames = Array.isArray(cmsConfig?.collections)
      ? cmsConfig.collections.map((c) => c?.name).filter(Boolean)
      : [];
    return SMART_COLLECTION_NAMES.map((fallback, i) => (i < 4 && cmsNames[i] ? cmsNames[i] : fallback));
  }, [cmsConfig]);

  const nikeFilters = [
    { id: "all", label: t("col.all") },
    { id: "sandals", label: t("col.sandals") },
    { id: "slippers", label: t("col.slippers") },
  ];

  // Hover state for popovers
  const [showDescription, setShowDescription] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [hoveredGalleryIdx, setHoveredGalleryIdx] = useState(0);
  const [isDesktopSplit, setIsDesktopSplit] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(1280);
  const descTimeoutRef = useRef(null);
  const galleryTimeoutRef = useRef(null);

  useEffect(() => {
    const updateViewport = () => {
      const w = window.innerWidth;
      setViewportWidth(w);
      setIsDesktopSplit(w >= 900);
    };
    updateViewport();
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  // Variation, Quantity & Personalization Note state for active product
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedQty, setSelectedQty] = useState(1);
  const [itemNote, setItemNote] = useState("");
  const [showNoteField, setShowNoteField] = useState(false);
  const [stagedByProduct, setStagedByProduct] = useState({});

  const activeVariations = React.useMemo(
    () => getProductVariations(activeProductData),
    [activeProductData]
  );

  const activeProductId = activeProductData
    ? `${activeProductData.id || ""}|${activeProductData.sku || ""}|${activeProductData.title || ""}`
    : "";

  const stagedItems = React.useMemo(
    () => (activeProductId ? stagedByProduct[activeProductId] || [] : []),
    [activeProductId, stagedByProduct]
  );

  // Reset active selection fields when switching products (keep staged list per product in memory)
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (addedTimerRef.current) {
        clearTimeout(addedTimerRef.current);
        addedTimerRef.current = null;
      }
      setAddedToCart(false);
      if (!hasActiveSelection || !activeProductData) {
        setShowDescription(false);
        setShowGallery(false);
        setHoveredGalleryIdx(0);
        setSelectedSize("");
        setSelectedColor("");
        setSelectedQty(1);
        setItemNote("");
        setShowNoteField(false);
        return;
      }
      const v = getProductVariations(activeProductData);
      setSelectedSize("");
      setSelectedColor("");
      setSelectedQty(1);
      setItemNote("");
      setVariationError("");
      setShowNoteField(Boolean(v.hasPersonalization));
      prefetchCheckoutSettings();
    });
    return () => {
      cancelled = true;
    };
  }, [hasActiveSelection, activeProductId, activeProductData]);

  const activeSizeObj = React.useMemo(() => {
    if (!selectedSize || activeVariations.sizes.length === 0) return null;
    return (
      activeVariations.sizes.find(
        (s) => s.label === selectedSize || s.abbr === selectedSize
      ) || null
    );
  }, [selectedSize, activeVariations.sizes]);

  const activeColorObj = React.useMemo(() => {
    if (!selectedColor || activeVariations.colors.length === 0) return null;
    return activeVariations.colors.find((c) => c.name === selectedColor) || null;
  }, [selectedColor, activeVariations.colors]);

  const effectiveRetailRaw = activeSizeObj?.price || activeProductData?.price || "";
  const { value: activeRetailNum } = parseRetailPrice(effectiveRetailRaw);
  const effectiveRetailFormatted =
    activeRetailNum > 0 ? formatUsd(activeRetailNum) : effectiveRetailRaw;
  const effectiveWholesaleNum = activeRetailNum > 0 ? getWholesalePrice(activeRetailNum) : 0;

  const stagedTotals = React.useMemo(() => {
    if (stagedItems.length === 0) {
      return {
        variationCount: 0,
        totalUnits: selectedQty,
        retailTotal: activeRetailNum * selectedQty,
        wholesaleTotal: effectiveWholesaleNum * selectedQty,
      };
    }
    let totalUnits = 0;
    let retailTotal = 0;
    let wholesaleTotal = 0;
    for (const item of stagedItems) {
      const q = Math.max(1, parseInt(item.qty, 10) || 1);
      const parsed = parseRetailPrice(item.price);
      totalUnits += q;
      retailTotal += parsed.value * q;
      wholesaleTotal += getWholesalePrice(parsed.value) * q;
    }
    return {
      variationCount: stagedItems.length,
      totalUnits,
      retailTotal: Math.round(retailTotal * 100) / 100,
      wholesaleTotal: Math.round(wholesaleTotal * 100) / 100,
    };
  }, [stagedItems, selectedQty, activeRetailNum, effectiveWholesaleNum]);

  const effectiveWholesaleTotalFormatted =
    stagedTotals.wholesaleTotal > 0
      ? formatUsd(stagedTotals.wholesaleTotal)
      : formatWholesaleUsd(effectiveRetailRaw);

  const buildSelectedProductPayload = () => {
    if (!activeProductData) return null;
    const cleanQty = Math.min(999, Math.max(1, parseInt(selectedQty, 10) || 1));
    const baseUsdFormatted = activeRetailNum > 0 ? `$${activeRetailNum}` : activeProductData.price;
    return {
      ...activeProductData,
      price: baseUsdFormatted || activeProductData.price,
      selectedSize: selectedSize || "",
      selectedColor: selectedColor || "",
      colorHex: activeColorObj?.hex || "",
      note: itemNote.trim(),
      qty: cleanQty,
    };
  };

  const makeStagedKey = (p) =>
    `${String(p.selectedSize || "").trim().toLowerCase()}|${String(p.selectedColor || "").trim().toLowerCase()}|${String(p.note || "").trim().toLowerCase()}`;

  const handleStageCurrentVariation = () => {
    if (!activeProductData || !activeProductId) return;
    if (
      (activeVariations.sizes.length > 0 && !selectedSize) ||
      (activeVariations.colors.length > 0 && !selectedColor)
    ) {
      setVariationError("Please select your preferred variation (size/color) and quantity first.");
      return;
    }
    setVariationError("");
    const payload = buildSelectedProductPayload();
    if (!payload) return;
    const stageKey = makeStagedKey(payload);
    setStagedByProduct((prev) => {
      const list = prev[activeProductId] ? [...prev[activeProductId]] : [];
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
      return { ...prev, [activeProductId]: list };
    });
    triggerFlyToCart({
      imageUrl: activeProductData.image_url,
      badge: payload.qty > 1 ? `+${payload.qty}` : "+1",
    });
    setSelectedQty(1);
    setItemNote("");
  };

  const handleUpdateStagedQty = (stageKey, nextQty) => {
    if (!activeProductId) return;
    setStagedByProduct((prev) => {
      const list = prev[activeProductId] || [];
      const updated =
        nextQty <= 0
          ? list.filter((it) => it._stageKey !== stageKey)
          : list.map((it) =>
              it._stageKey === stageKey
                ? { ...it, qty: Math.min(999, nextQty) }
                : it
            );
      return { ...prev, [activeProductId]: updated };
    });
  };

  const handleRemoveStaged = (stageKey) => {
    if (!activeProductId) return;
    setStagedByProduct((prev) => ({
      ...prev,
      [activeProductId]: (prev[activeProductId] || []).filter(
        (it) => it._stageKey !== stageKey
      ),
    }));
  };

  const handleClearStaged = () => {
    if (!activeProductId) return;
    setStagedByProduct((prev) => ({
      ...prev,
      [activeProductId]: [],
    }));
  };

  const getCheckoutItemsList = () => {
    if (stagedItems.length > 0) {
      return stagedItems.map(({ _stageKey, colorHex, ...clean }) => clean);
    }
    const single = buildSelectedProductPayload();
    if (!single) return [];
    const { colorHex, ...clean } = single;
    return [clean];
  };

  const handleBuyNowClick = () => {
    if (!activeProductData) return;

    // Require explicit variation selection when product has sizes or colors (unless already staged)
    if (stagedItems.length === 0) {
      const needsSize = activeVariations.sizes.length > 0 && !selectedSize;
      const needsColor = activeVariations.colors.length > 0 && !selectedColor;
      if (needsSize || needsColor) {
        setVariationError(
          "Please choose the variation (size / color) and quantity you want before clicking Buy Now."
        );
        return;
      }
    }

    setVariationError("");
    const itemsList = getCheckoutItemsList();
    if (itemsList.length === 0) return;

    setBuyNowItems(itemsList);
    setBuyNowOpen(true);
  };

  const handleAddToCartClick = async () => {
    if (!activeProductData || addingToCart) return;

    if (stagedItems.length === 0) {
      const needsSize = activeVariations.sizes.length > 0 && !selectedSize;
      const needsColor = activeVariations.colors.length > 0 && !selectedColor;
      if (needsSize || needsColor) {
        setVariationError(
          "Please choose the variation (size / color) and quantity you want before adding to cart."
        );
        return;
      }
    }

    setVariationError("");
    const itemsList = getCheckoutItemsList();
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
        imageUrl: activeProductData.image_url,
        badge: totalAdded > 1 ? `+${totalAdded}` : "+1",
      });
      if (stagedItems.length > 0) {
        handleClearStaged();
      }
      setAddedToCart(true);
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
      addedTimerRef.current = setTimeout(() => setAddedToCart(false), 3500);
    } catch (err) {
      setVariationError(err.message || "Could not add item to cart.");
    } finally {
      setAddingToCart(false);
    }
  };

  const handleUnlockWholesaleClick = async () => {
    if (!activeProductData) return;
    const itemsList = getCheckoutItemsList();
    if (itemsList.length === 0) return;
    const payload = itemsList.length === 1 ? itemsList[0] : itemsList;
    await openUnlockWholesale(payload);
    if (stagedItems.length > 0) {
      handleClearStaged();
    }
  };

  const handleDescEnter = () => {
    if (galleryTimeoutRef.current) clearTimeout(galleryTimeoutRef.current);
    setShowGallery(false);
    if (descTimeoutRef.current) clearTimeout(descTimeoutRef.current);
    setShowDescription(true);
  };
  const handleDescLeave = () => {
    descTimeoutRef.current = setTimeout(() => setShowDescription(false), isDesktopSplit ? 340 : 200);
  };
  const handleGalleryEnter = () => {
    if (descTimeoutRef.current) clearTimeout(descTimeoutRef.current);
    setShowDescription(false);
    if (galleryTimeoutRef.current) clearTimeout(galleryTimeoutRef.current);
    setShowGallery(true);
  };
  const handleGalleryLeave = () => {
    galleryTimeoutRef.current = setTimeout(() => setShowGallery(false), isDesktopSplit ? 340 : 200);
  };

  useEffect(() => {
    return () => {
      if (descTimeoutRef.current) clearTimeout(descTimeoutRef.current);
      if (galleryTimeoutRef.current) clearTimeout(galleryTimeoutRef.current);
    };
  }, []);

  // Filter out main image from gallery popover so only additional photos appear
  const normalizeGalleryKey = (url) =>
    String(url || "")
      .trim()
      .replace(/^https?:\/\/ik\.imagekit\.io\/[^/]+/i, "")
      .replace(/^https?:\/\/(?:www\.)?handmadebestseller\.com/i, "")
      .split("?")[0]
      .split("#")[0]
      .replace(/\/+$/, "")
      .toLowerCase();

  const galleryImages = React.useMemo(() => {
    const raw = Array.isArray(activeProductData?.gallery) ? activeProductData.gallery : [];
    const mainKey = normalizeGalleryKey(activeProductData?.image_url);
    const seen = new Set();
    if (mainKey) seen.add(mainKey);
    const list = [];
    for (const url of raw) {
      const clean = String(url || "").trim();
      if (!clean) continue;
      const key = normalizeGalleryKey(clean);
      if (key && !seen.has(key)) {
        seen.add(key);
        list.push(clean);
      }
    }
    return list;
  }, [activeProductData]);

  const hasGallery = galleryImages.length > 0;
  const activeDescPanelWidth = Math.min(460, Math.round(viewportWidth * 0.43));
  const activeGalleryPanelWidth = Math.min(500, Math.round(viewportWidth * 0.45));
  const isSplitPanelOpen = Boolean(
    isDesktopSplit &&
      hasActiveSelection &&
      activeProductData &&
      (showDescription || (showGallery && hasGallery))
  );

  // Sync split-preview state directly into the 3D scene rigState without re-rendering ShoeGrid
  useEffect(() => {
    if (isSplitPanelOpen) {
      rigState.splitPreview = true;
      rigState.splitPanelWidthPx =
        showGallery && hasGallery ? activeGalleryPanelWidth : activeDescPanelWidth;
    } else {
      rigState.splitPreview = false;
      rigState.splitPanelWidthPx = 0;
    }
    return () => {
      rigState.splitPreview = false;
      rigState.splitPanelWidthPx = 0;
    };
  }, [
    isSplitPanelOpen,
    showGallery,
    hasGallery,
    activeGalleryPanelWidth,
    activeDescPanelWidth,
  ]);

  if (slotInfo.hidden) return null;

  return (
    <div
      className={`control-bar-container ${isTopSlot ? "control-bar-top" : "control-bar-bottom"} ${!isLeftSlot && !isRightSlot ? "is-centered" : ""} ${hasActiveSelection ? "has-product-actions" : ""}`}
      style={{
        position: "fixed",
        ...(isTopSlot
          ? { top: "calc(var(--hbs-top-bar-offset, 28px) + 17px)" }
          : { bottom: hasActiveSelection ? "72px" : "13px" }),
        left: isRightSlot ? "auto" : isLeftSlot ? "24px" : "0",
        right: isLeftSlot ? "auto" : isRightSlot ? "24px" : "0",
        display: "flex",
        flexDirection: isTopSlot ? "column-reverse" : "column",
        justifyContent: isTopSlot ? "flex-start" : "flex-end",
        alignItems: isLeftSlot
          ? "flex-start"
          : isRightSlot
          ? "flex-end"
          : "center",
        zIndex: 100,
        pointerEvents: "none",
      }}
    >
      {/* --- POPOVER PANELS (right-side split view on desktop; centered popover on mobile) --- */}
      <AnimatePresence>
        {showDescription && activeProductData && (
          <motion.div
            key="desc-popover"
            initial={
              isDesktopSplit
                ? { opacity: 0, x: 32, scale: 0.98 }
                : { opacity: 0, y: isTopSlot ? -12 : 12, scale: 0.96 }
            }
            animate={isDesktopSplit ? { opacity: 1, x: 0, scale: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={
              isDesktopSplit
                ? { opacity: 0, x: 32, scale: 0.98 }
                : { opacity: 0, y: isTopSlot ? -12 : 12, scale: 0.96 }
            }
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            onMouseEnter={handleDescEnter}
            onMouseLeave={handleDescLeave}
            className="popover-panel"
            style={{
              ...(isDesktopSplit
                ? {
                    position: "fixed",
                    right: "28px",
                    top: "calc(var(--hbs-top-bar-offset, 28px) + 74px)",
                    width: `${activeDescPanelWidth}px`,
                    maxWidth: "calc(100vw - 56px)",
                    maxHeight: hasActiveSelection
                      ? "calc(100vh - var(--hbs-top-bar-offset, 28px) - 260px)"
                      : "calc(100vh - var(--hbs-top-bar-offset, 28px) - 156px)",
                    margin: 0,
                  }
                : {
                    maxWidth: "460px",
                    width: "90vw",
                    maxHeight: "340px",
                    ...(isTopSlot ? { marginTop: "12px" } : { marginBottom: "12px" }),
                  }),
              padding: isDesktopSplit ? "24px" : "20px",
              background: isDark
                ? "linear-gradient(135deg, rgba(22, 22, 28, 0.96) 0%, rgba(16, 16, 22, 0.94) 100%)"
                : "linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, rgba(250, 245, 255, 0.91) 100%)",
              backdropFilter: "blur(40px) saturate(200%)",
              WebkitBackdropFilter: "blur(40px) saturate(200%)",
              borderRadius: "22px",
              border: isDark ? "1px solid rgba(255, 255, 255, 0.14)" : "1px solid rgba(255, 255, 255, 0.55)",
              boxShadow: isDark
                ? "0 18px 52px rgba(0, 0, 0, 0.58)"
                : "0 16px 46px rgba(0, 0, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.7)",
              overflowY: "auto",
              pointerEvents: "auto",
              color: isDark ? "#f5f5f4" : "#111",
              zIndex: 140,
            }}
          >
            {/* Product card header */}
            <div style={{ display: "flex", gap: "12px", alignItems: "center", marginBottom: "14px", paddingBottom: "12px", borderBottom: isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid rgba(0,0,0,0.06)" }}>
              {!isDesktopSplit && activeProductData.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeProductData.image_url}
                  alt={activeProductData.title}
                  style={{
                    width: "56px",
                    height: "56px",
                    borderRadius: "10px",
                    objectFit: "cover",
                    background: isDark ? "#23232c" : "#f3f3f3",
                    flexShrink: 0,
                  }}
                />
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                {isDesktopSplit && (
                  <div
                    style={{
                      fontSize: "10.5px",
                      fontWeight: "700",
                      letterSpacing: "0.1em",
                      textTransform: "uppercase",
                      color: isDark ? "#d6b89c" : "#6b5546",
                      marginBottom: "6px",
                    }}
                  >
                    {tLabel(cmsConfig.buttons.description)}
                  </div>
                )}
                <div style={{ fontSize: isDesktopSplit ? "15.5px" : "13.5px", fontWeight: "700", color: isDark ? "#f5f5f4" : "#111", lineHeight: "1.35", marginBottom: "6px" }}>
                  {activeProductData.title}
                </div>
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                  {activeProductData.price && (
                    <span style={{ fontSize: isDesktopSplit ? "14px" : "13px", fontWeight: "700", color: isDark ? "#f5f5f4" : "#111" }}>
                      {formatUsd(activeProductData.price)}
                    </span>
                  )}
                  {activeProductData.sku && (
                    <span style={{
                      fontSize: "10.5px",
                      fontWeight: "600",
                      color: isDark ? "#d4d4d8" : "#555",
                      background: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)",
                      padding: "2px 7px",
                      borderRadius: "6px",
                      letterSpacing: "0.02em",
                    }}>
                      {t("prod.sku")}: {activeProductData.sku}
                    </span>
                  )}
                  {hasGallery && (
                    <span style={{ fontSize: "10.5px", color: isDark ? "#a1a1aa" : "#777" }}>
                      {galleryImages.length} {t("prod.gallery")}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {activeProductData.description && (
              <p style={{
                margin: 0,
                fontSize: isDesktopSplit ? "13.5px" : "13px",
                lineHeight: "1.75",
                color: isDark ? "#d4d4d8" : "#333",
                fontWeight: "400",
                whiteSpace: "pre-line",
              }}>
                {activeProductData.description}
              </p>
            )}

            {activeProductData.details && Object.keys(activeProductData.details).length > 0 && (
              <div style={{
                marginTop: "14px",
                paddingTop: "12px",
                borderTop: isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid rgba(0,0,0,0.06)",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "8px 14px",
              }}>
                {Object.entries(activeProductData.details).slice(0, 12).map(([key, value]) => (
                  <div key={key} style={{ fontSize: "11.5px", color: isDark ? "#a1a1aa" : "#555", minWidth: 0 }}>
                    <span style={{ fontWeight: "600", color: isDark ? "#f5f5f4" : "#222" }}>{key}:</span>{" "}
                    <span style={{ wordBreak: "break-word" }}>{String(value)}</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {showGallery && hasGallery && (
          <motion.div
            key="gallery-popover"
            initial={
              isDesktopSplit
                ? { opacity: 0, x: 32, scale: 0.98 }
                : { opacity: 0, y: isTopSlot ? -12 : 12, scale: 0.96 }
            }
            animate={isDesktopSplit ? { opacity: 1, x: 0, scale: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={
              isDesktopSplit
                ? { opacity: 0, x: 32, scale: 0.98 }
                : { opacity: 0, y: isTopSlot ? -12 : 12, scale: 0.96 }
            }
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            onMouseEnter={handleGalleryEnter}
            onMouseLeave={handleGalleryLeave}
            className="popover-panel"
            style={{
              ...(isDesktopSplit
                ? {
                    position: "fixed",
                    right: "28px",
                    top: "calc(var(--hbs-top-bar-offset, 28px) + 74px)",
                    width: `${activeGalleryPanelWidth}px`,
                    maxWidth: "calc(100vw - 56px)",
                    maxHeight: hasActiveSelection
                      ? "calc(100vh - var(--hbs-top-bar-offset, 28px) - 260px)"
                      : "calc(100vh - var(--hbs-top-bar-offset, 28px) - 156px)",
                    margin: 0,
                  }
                : {
                    maxWidth: "520px",
                    width: "90vw",
                    ...(isTopSlot ? { marginTop: "12px" } : { marginBottom: "12px" }),
                  }),
              padding: isDesktopSplit ? "16px" : "12px",
              background: isDark
                ? "linear-gradient(135deg, rgba(22, 22, 28, 0.96) 0%, rgba(16, 16, 22, 0.94) 100%)"
                : "linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, rgba(250, 248, 255, 0.92) 100%)",
              backdropFilter: "blur(40px) saturate(200%)",
              WebkitBackdropFilter: "blur(40px) saturate(200%)",
              borderRadius: "22px",
              border: isDark ? "1px solid rgba(255, 255, 255, 0.14)" : "1px solid rgba(255, 255, 255, 0.55)",
              boxShadow: isDark
                ? "0 18px 54px rgba(0, 0, 0, 0.58)"
                : "0 16px 50px rgba(0, 0, 0, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.7)",
              pointerEvents: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              overflowY: "auto",
              zIndex: 140,
            }}
          >
            {isDesktopSplit && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0 2px",
                }}
              >
                <span
                  style={{
                    fontSize: "10.5px",
                    fontWeight: "700",
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    color: isDark ? "#d6b89c" : "#6b5546",
                  }}
                >
                  {tLabel(cmsConfig.buttons.gallery)}
                </span>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: "600",
                    color: isDark ? "#a1a1aa" : "#666",
                  }}
                >
                  {Math.min(hoveredGalleryIdx, Math.max(0, galleryImages.length - 1)) + 1} / {galleryImages.length}
                </span>
              </div>
            )}

            {/* Zoomed preview */}
            <AnimatePresence mode="wait">
              <motion.div
                key={hoveredGalleryIdx}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                style={{
                  width: "100%",
                  height: isDesktopSplit ? "clamp(240px, 44vh, 400px)" : "300px",
                  borderRadius: "14px",
                  overflow: "hidden",
                  background: isDark ? "#18181f" : "#f0f0f0",
                  position: "relative",
                  flexShrink: 0,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={galleryImages[hoveredGalleryIdx] || galleryImages[0]}
                  alt={`${activeProductData.title} - zoomed view`}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    display: "block",
                  }}
                />
                {/* Image counter */}
                <div style={{
                  position: "absolute",
                  bottom: "8px",
                  right: "10px",
                  background: "rgba(0,0,0,0.55)",
                  color: "#fff",
                  fontSize: "10px",
                  fontWeight: "500",
                  padding: "3px 8px",
                  borderRadius: "8px",
                  fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
                  letterSpacing: "0.02em",
                }}>
                  {Math.min(hoveredGalleryIdx, Math.max(0, galleryImages.length - 1)) + 1} / {galleryImages.length}
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Thumbnail strip */}
            <div style={{
              display: "flex",
              gap: "8px",
              overflowX: "auto",
              padding: "2px 0",
              scrollbarWidth: "none",
              flexShrink: 0,
            }}>
              {galleryImages.map((url, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: idx * 0.03 }}
                  onMouseEnter={() => setHoveredGalleryIdx(idx)}
                  style={{
                    flexShrink: 0,
                    width: isDesktopSplit ? "62px" : "56px",
                    height: isDesktopSplit ? "62px" : "56px",
                    borderRadius: "10px",
                    overflow: "hidden",
                    cursor: "pointer",
                    background: isDark ? "#23232c" : "#f5f5f5",
                    border: hoveredGalleryIdx === idx
                      ? isDark ? "2px solid #d6b89c" : "2px solid rgba(0,0,0,0.8)"
                      : "2px solid transparent",
                    opacity: hoveredGalleryIdx === idx ? 1 : 0.6,
                    transition: "border 0.15s ease, opacity 0.15s ease",
                  }}
                >
                  <img
                    src={url}
                    alt={`${activeProductData.title} - thumb ${idx + 1}`}
                    loading="lazy"
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                </motion.div>
              ))}
            </div>
            {/* Hide scrollbar */}
            <style>{`
              .popover-panel div::-webkit-scrollbar { display: none; }
            `}</style>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- VARIATION, QUANTITY & STAGING CARD (when product is selected) --- */}
      <AnimatePresence>
        {hasActiveSelection && activeProductData && (
          <motion.div
            key={`var-bar-${activeProductId}`}
            className="hbs-var-bar"
            initial={{ opacity: 0, y: isTopSlot ? -10 : 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: isTopSlot ? -10 : 10, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 450, damping: 30 }}
            style={{
              width: "min(680px, calc(100vw - 24px))",
              maxWidth: "fit-content",
              ...(isTopSlot ? { marginTop: "10px" } : { marginBottom: "10px" }),
              padding: "10px 14px",
              background: isDark
                ? "linear-gradient(135deg, rgba(22, 22, 28, 0.96) 0%, rgba(16, 16, 22, 0.94) 100%)"
                : "linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, rgba(250, 246, 242, 0.92) 100%)",
              backdropFilter: "blur(32px) saturate(180%)",
              WebkitBackdropFilter: "blur(32px) saturate(180%)",
              borderRadius: "18px",
              border: isDark ? "1px solid rgba(255, 255, 255, 0.14)" : "1px solid rgba(255, 255, 255, 0.6)",
              boxShadow: isDark ? "0 12px 34px rgba(0, 0, 0, 0.52)" : "0 8px 28px rgba(0, 0, 0, 0.11)",
              pointerEvents: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
              color: isDark ? "#f5f5f4" : "#111",
            }}
          >
            {/* Temporarily Saved Variations List */}
            {stagedItems.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "5px",
                  paddingBottom: "8px",
                  borderBottom: isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid rgba(0,0,0,0.08)",
                  maxHeight: "132px",
                  overflowY: "auto",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", fontSize: "11px" }}>
                  <span style={{ fontWeight: "700", color: isDark ? "#d6b89c" : "#3b2314" }}>
                    {stagedTotals.variationCount} × ({stagedTotals.totalUnits})
                    {stagedTotals.retailTotal > 0 && (
                      <span style={{ fontWeight: "600", color: isDark ? "#a1a1aa" : "#555", marginLeft: "6px" }}>
                        {formatUsd(stagedTotals.retailTotal)}
                        {" · "}
                        <span style={{ color: isDark ? "#d6b89c" : "#3b2314" }}>
                          {formatUsd(stagedTotals.wholesaleTotal)} {t("prod.wholesale")}
                        </span>
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearStaged}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: isDark ? "#f87171" : "#dc2626",
                      fontSize: "11px",
                      fontWeight: "600",
                      cursor: "pointer",
                      padding: "2px 4px",
                    }}
                  >
                    {t("cart.clearCart")}
                  </button>
                </div>

                {stagedItems.map((it) => {
                  const rowPrice = parseRetailPrice(it.price);
                  const rowTotal = rowPrice.value * (parseInt(it.qty, 10) || 1);
                  return (
                    <div
                      key={it._stageKey}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        background: isDark ? "rgba(32,32,40,0.9)" : "rgba(255,255,255,0.88)",
                        border: isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid rgba(0,0,0,0.08)",
                        borderRadius: "10px",
                        padding: "5px 8px",
                        fontSize: "11.5px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", minWidth: 0, flex: 1, flexWrap: "wrap" }}>
                        {it.colorHex && (
                          <span
                            style={{
                              width: "12px",
                              height: "12px",
                              borderRadius: "50%",
                              background: it.colorHex,
                              border: isDark ? "1px solid rgba(255,255,255,0.35)" : "1px solid rgba(0,0,0,0.28)",
                              flexShrink: 0,
                            }}
                          />
                        )}
                        <span style={{ fontWeight: "600", color: isDark ? "#f5f5f4" : "#111" }}>
                          {[it.selectedSize, it.selectedColor].filter(Boolean).join(" · ") || t("prod.standard")}
                        </span>
                        {it.note && (
                          <span style={{ fontSize: "10.5px", color: isDark ? "#d6b89c" : "#6b5546", background: isDark ? "rgba(59,35,20,0.4)" : "#fff7ed", padding: "1px 6px", borderRadius: "5px", border: isDark ? "1px solid rgba(214,184,156,0.22)" : "1px solid rgba(59,35,20,0.14)", maxWidth: "150px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {it.note}
                          </span>
                        )}
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", background: isDark ? "#121216" : "#f2f2f2", borderRadius: "7px", padding: "1px" }}>
                          <button
                            type="button"
                            onClick={() => handleUpdateStagedQty(it._stageKey, (parseInt(it.qty, 10) || 1) - 1)}
                            style={{ ...miniQtyBtnStyle, background: isDark ? "#272730" : "#fff", color: isDark ? "#f5f5f4" : "#111" }}
                            aria-label="Decrease staged quantity"
                          >
                            −
                          </button>
                          <span style={{ fontSize: "11.5px", fontWeight: "700", minWidth: "18px", textAlign: "center", color: isDark ? "#f5f5f4" : "#111" }}>
                            {it.qty}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              handleUpdateStagedQty(it._stageKey, (parseInt(it.qty, 10) || 1) + 1);
                              triggerFlyToCart({
                                imageUrl: activeProductData?.image_url,
                                sourceEl: e.currentTarget,
                                badge: "+1",
                              });
                            }}
                            style={{ ...miniQtyBtnStyle, background: isDark ? "#272730" : "#fff", color: isDark ? "#f5f5f4" : "#111" }}
                            aria-label="Increase staged quantity"
                          >
                            +
                          </button>
                        </div>
                        {rowTotal > 0 && (
                          <span style={{ fontSize: "11px", fontWeight: "600", color: isDark ? "#e4e4e7" : "#333", minWidth: "42px", textAlign: "right" }}>
                            {formatUsd(rowTotal)}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveStaged(it._stageKey)}
                          aria-label={t("cart.remove")}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: isDark ? "#a1a1aa" : "#999",
                            fontSize: "14px",
                            cursor: "pointer",
                            lineHeight: 1,
                            padding: "0 2px",
                          }}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Sizes & Colors Picker Row */}
            {(activeVariations.sizes.length > 0 || activeVariations.colors.length > 0) && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                }}
              >
                {activeVariations.sizes.length > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap", justifyContent: "center" }}>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: isDark ? "#a1a1aa" : "#555", marginRight: "2px" }}>
                      {t("prod.size")}:
                    </span>
                    {activeVariations.sizes.map((s) => {
                      const label = s.label || s.abbr;
                      const active = selectedSize === label || selectedSize === s.abbr;
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => setSelectedSize(label)}
                          title={s.price ? `${label} — ${formatUsd(s.price)}` : label}
                          style={{
                            border: active
                              ? isDark ? "1.5px solid #d6b89c" : "1.5px solid #111"
                              : isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.14)",
                            background: active
                              ? "#3b2314"
                              : isDark ? "rgba(32,32,40,0.9)" : "rgba(255,255,255,0.8)",
                            color: active
                              ? "#f8f3ed"
                              : isDark ? "#e4e4e7" : "#222",
                            borderRadius: "8px",
                            padding: "4px 9px",
                            fontSize: "11.5px",
                            fontWeight: "600",
                            cursor: "pointer",
                            lineHeight: 1.2,
                          }}
                        >
                          {s.abbr || label}
                          {s.price && activeVariations.sizes.some((x) => x.price !== activeVariations.sizes[0].price) && (
                            <span style={{ opacity: 0.78, marginLeft: "4px", fontSize: "10.5px" }}>
                              {formatUsd(s.price)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {activeVariations.colors.length > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", justifyContent: "center" }}>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: isDark ? "#a1a1aa" : "#555" }}>
                      {t("prod.color")}{selectedColor ? `: ${selectedColor}` : ":"}
                    </span>
                    {activeVariations.colors.map((c) => {
                      const active = selectedColor === c.name;
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => setSelectedColor(c.name)}
                          title={c.name}
                          aria-label={`${t("prod.color")} ${c.name}`}
                          style={{
                            width: "22px",
                            height: "22px",
                            borderRadius: "50%",
                            background: c.hex || "#888",
                            border: active
                              ? isDark ? "2px solid #f8f3ed" : "2px solid #111"
                              : isDark ? "1px solid rgba(255,255,255,0.32)" : "1px solid rgba(0,0,0,0.28)",
                            boxShadow: active
                              ? isDark ? "0 0 0 2px #141418 inset, 0 2px 6px rgba(0,0,0,0.5)" : "0 0 0 2px #fff inset, 0 2px 6px rgba(0,0,0,0.22)"
                              : "none",
                            cursor: "pointer",
                            padding: 0,
                            flexShrink: 0,
                          }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Personalization / Color Note Input */}
            {(activeVariations.hasPersonalization || showNoteField) && (
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <input
                  type="text"
                  value={itemNote}
                  onChange={(e) => setItemNote(e.target.value)}
                  placeholder={
                    activeVariations.personalizationPrompt ||
                    t("prod.notePlaceholder")
                  }
                  maxLength={220}
                  style={{
                    flex: 1,
                    minWidth: "220px",
                    padding: "7px 12px",
                    borderRadius: "10px",
                    border: activeVariations.hasPersonalization
                      ? isDark ? "1px solid rgba(214,184,156,0.4)" : "1px solid rgba(59,35,20,0.35)"
                      : isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.14)",
                    background: isDark ? "#121216" : "rgba(255,255,255,0.92)",
                    fontSize: "12px",
                    color: isDark ? "#f5f5f4" : "#111",
                    outline: "none",
                  }}
                />
              </div>
            )}

            {/* Quantity Stepper + Add Variation Action Row */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "11px", fontWeight: "700", color: isDark ? "#a1a1aa" : "#555" }}>{t("prod.qty")}:</span>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    background: isDark ? "#121216" : "rgba(0,0,0,0.06)",
                    borderRadius: "9px",
                    padding: "2px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    style={{ ...qtyBtnStyle, background: isDark ? "#272730" : "#fff", color: isDark ? "#f5f5f4" : "#111" }}
                  >
                    −
                  </button>
                  <span
                    style={{
                      minWidth: "26px",
                      textAlign: "center",
                      fontSize: "12.5px",
                      fontWeight: "700",
                      color: isDark ? "#f5f5f4" : "#111",
                    }}
                  >
                    {selectedQty}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      setSelectedQty((q) => Math.min(999, q + 1));
                      triggerFlyToCart({
                        imageUrl: activeProductData?.image_url,
                        sourceEl: e.currentTarget,
                        badge: "+1",
                      });
                    }}
                    aria-label="Increase quantity"
                    style={{ ...qtyBtnStyle, background: isDark ? "#272730" : "#fff", color: isDark ? "#f5f5f4" : "#111" }}
                  >
                    +
                  </button>
                </div>
              </div>

              {(activeVariations.sizes.length > 0 ||
                activeVariations.colors.length > 0 ||
                activeVariations.hasPersonalization ||
                showNoteField ||
                stagedItems.length > 0) && (
                <button
                  type="button"
                  onClick={handleStageCurrentVariation}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    border: isDark ? "1px solid rgba(214,184,156,0.3)" : "1px solid rgba(59,35,20,0.28)",
                    background: isDark ? "rgba(59,35,20,0.45)" : "rgba(59,35,20,0.08)",
                    color: isDark ? "#f8f3ed" : "#3b2314",
                    borderRadius: "9px",
                    padding: "5px 11px",
                    fontSize: "11.5px",
                    fontWeight: "700",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  <span>+ {t("prod.addVariation")}</span>
                  {selectedQty > 1 && <span style={{ opacity: 0.78 }}>(×{selectedQty})</span>}
                </button>
              )}

              {activeRetailNum > 0 && stagedItems.length === 0 && (
                <span style={{ fontSize: "11.5px", fontWeight: "600", color: isDark ? "#a1a1aa" : "#555" }}>
                  {t("prod.total")}:{" "}
                  <strong style={{ color: isDark ? "#f5f5f4" : "#111" }}>
                    {formatUsd(activeRetailNum * selectedQty)}
                  </strong>
                </span>
              )}
            </div>

            {variationError && (
              <div
                role="alert"
                style={{
                  background: isDark ? "rgba(220,38,38,0.18)" : "#fef2f2",
                  border: isDark ? "1px solid rgba(248,113,113,0.35)" : "1px solid #fecaca",
                  color: isDark ? "#fca5a5" : "#b91c1c",
                  fontSize: "11.5px",
                  fontWeight: "600",
                  padding: "7px 11px",
                  borderRadius: "10px",
                  textAlign: "center",
                }}
              >
                {variationError}
              </div>
            )}

            {addedToCart && !variationError && (
              <div
                style={{
                  background: isDark ? "rgba(22,163,74,0.18)" : "#f0fdf4",
                  border: isDark ? "1px solid rgba(74,222,128,0.35)" : "1px solid #86efac",
                  color: isDark ? "#86efac" : "#166534",
                  fontSize: "11.5px",
                  fontWeight: "600",
                  padding: "7px 11px",
                  borderRadius: "10px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                }}
              >
                <span>
                  ✓ {isGuestCart ? t("prod.savedFor2h") : t("prod.addedToCart")}
                </span>
                <button
                  type="button"
                  onClick={() => setCartDrawerOpen(true)}
                  style={{
                    border: "none",
                    background: isDark ? "#16a34a" : "#15803d",
                    color: "#fff",
                    borderRadius: "7px",
                    padding: "4px 9px",
                    fontSize: "11px",
                    fontWeight: "700",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  {t("nav.cart")} →
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <BuyNowCheckoutModal
        open={buyNowOpen}
        items={buyNowItems}
        onClose={() => setBuyNowOpen(false)}
        fallbackStripeEnabled={Boolean(cmsConfig?.stripe?.enabled)}
      />

      {/* 
        THE ISLAND CONTAINER
        - layout: Animates width/height changes
        - borderRadius: 32px is standard for pill shapes
      */}
      <motion.div
        className="control-bar-island"
        layout
        transition={islandTransition}
        style={{
          background: isDark
            ? "linear-gradient(135deg, rgba(28, 26, 32, 0.86) 0%, rgba(18, 18, 24, 0.88) 100%)"
            : "linear-gradient(135deg, rgba(255, 240, 235, 0.4) 0%, rgba(255, 255, 255, 0.3) 50%, rgba(245, 235, 255, 0.4) 100%)",
          backdropFilter: "blur(40px) saturate(200%)",
          WebkitBackdropFilter: "blur(40px) saturate(200%)",
          borderRadius: "20px",
          border: isDark ? "1px solid rgba(255, 255, 255, 0.16)" : "1px solid rgba(255, 255, 255, 0.3)",
          boxShadow: isDark
            ? "0 8px 28px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.08)"
            : "0 6px 24px rgba(0, 0, 0, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.5)",
          padding: "3px",
          display: "flex",
          alignItems: "center",
          pointerEvents: "auto",
          height: "36px",
          maxWidth: "calc(100vw - 20px)",
          overflowX: "auto",
          overflowY: "hidden",
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "none",
          touchAction: "pan-x",
          fontSize: "12px",
          lineHeight: "18px",
          textAlign: "center",
        }}
      >
        {/* 
          mode="popLayout" is CRITICAL. 
          It lets the outgoing component "pop" out of the layout flow 
          so the container can instantly shrink/grow to the new content's size.
        */}
        <AnimatePresence mode="popLayout" initial={false}>
          {hasActiveSelection ? (
            /* ---------------- STATE 1: PRODUCT ACTIONS (Active Selection) ---------------- */
            <motion.div
              key="product-actions-mode"
              initial={{
                opacity: 0,
                scale: 0.9,
                filter: "blur(4px)",
              }}
              animate={{
                opacity: 1,
                scale: 1,
                filter: "blur(0px)",
              }}
              exit={{
                opacity: 0,
                scale: 0.9,
                filter: "blur(4px)",
              }}
              transition={{
                ...islandTransition,
                opacity: { duration: 0.2 },
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
              }}
            >
              {/* Add to Cart Button (works without login for 2h or synced with account) */}
              <motion.button
                type="button"
                onClick={handleAddToCartClick}
                disabled={addingToCart}
                style={{
                  background: addedToCart
                    ? "#15803d"
                    : isDark
                    ? "rgba(214, 184, 156, 0.16)"
                    : "rgba(59, 35, 20, 0.1)",
                  color: addedToCart
                    ? "#ffffff"
                    : isDark
                    ? "#f8f3ed"
                    : "#3b2314",
                  border: addedToCart
                    ? "1px solid #16a34a"
                    : isDark
                    ? "1px solid rgba(214, 184, 156, 0.36)"
                    : "1px solid rgba(59, 35, 20, 0.24)",
                  borderRadius: "16px",
                  padding: "0 12px",
                  height: "30px",
                  fontSize: "11px",
                  fontWeight: "700",
                  cursor: addingToCart ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                }}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
              >
                <CartBasketIcon size={13} strokeWidth={2.2} />
                {addedToCart
                  ? `✓ ${t("prod.addedToCart")}`
                  : stagedTotals.totalUnits > 1
                  ? `${t("prod.addToCart")} (${stagedTotals.totalUnits})`
                  : t("prod.addToCart")}
              </motion.button>

              {/* Buy Now Button */}
              <motion.button
                onClick={handleBuyNowClick}
                style={{
                  background: isDark ? "#f5f5f4" : "#000",
                  color: isDark ? "#111111" : "#fff",
                  border: "none",
                  borderRadius: "16px",
                  padding: "0 12px",
                  height: "30px",
                  fontSize: "11px",
                  fontWeight: "600",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  whiteSpace: "nowrap",
                }}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
                {stagedTotals.totalUnits > 1
                  ? `${tLabel(cmsConfig.buttons.buyNow)} (${stagedTotals.totalUnits})`
                  : tLabel(cmsConfig.buttons.buyNow)}
              </motion.button>

              {/* Wholesale Button (Faire redirect — controlled by Admin toggle, disabled by default) */}
              {Boolean(cmsConfig?.wholesale?.showFaireLink) && activeProductData?.product_url && (
                <motion.button
                  onClick={() => {
                    window.open(activeProductData.product_url, "_blank");
                  }}
                  style={{
                    background: "transparent",
                    color: isDark ? "#e4e4e7" : "#333",
                    border: isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.08)",
                    borderRadius: "16px",
                    padding: "0 10px",
                    height: "30px",
                    fontSize: "11px",
                    fontWeight: "500",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    whiteSpace: "nowrap",
                    transition: "background 0.2s ease",
                  }}
                  whileHover={{ scale: 1.03, backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }}
                  whileTap={{ scale: 0.95 }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                    <polyline points="15 3 21 3 21 9" />
                    <line x1="10" y1="14" x2="21" y2="3" />
                  </svg>
                  {tLabel(cmsConfig.buttons.wholesale || "Wholesale")}
                </motion.button>
              )}

              {/* NEW Unlock Wholesale (50% Off direct wholesale account) */}
              <motion.button
                onClick={handleUnlockWholesaleClick}
                title={t("banner.wholesaleText", { amount: formatUsd(200) })}
                style={{
                  background: "var(--hbs-accent-bg, #3b2314)",
                  color: "var(--hbs-accent-text, #f8f3ed)",
                  border: "none",
                  borderRadius: "16px",
                  padding: "0 11px",
                  height: "30px",
                  fontSize: "11px",
                  fontWeight: "600",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  whiteSpace: "nowrap",
                }}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                </svg>
                {effectiveRetailRaw || stagedTotals.wholesaleTotal > 0
                  ? `${effectiveWholesaleTotalFormatted}${stagedTotals.totalUnits > 1 ? ` (${stagedTotals.totalUnits})` : ""}`
                  : t("prod.unlock50")}
              </motion.button>

              {/* Toggle Color / Personalization Note Button */}
              <motion.button
                type="button"
                onClick={() => setShowNoteField((v) => !v)}
                title="Add color or personalization note"
                style={{
                  background: showNoteField || itemNote.trim()
                    ? isDark ? "rgba(59,35,20,0.55)" : "rgba(59,35,20,0.12)"
                    : "transparent",
                  color: showNoteField || itemNote.trim()
                    ? isDark ? "#f8f3ed" : "#3b2314"
                    : isDark ? "#e4e4e7" : "#333",
                  border: isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.08)",
                  borderRadius: "16px",
                  padding: "0 8px",
                  height: "28px",
                  fontSize: "11px",
                  fontWeight: "600",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                }}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.94 }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
              </motion.button>

              {/* Save Product Button */}
              <motion.button
                onClick={() => toggleSaved(activeProductData, "saved")}
                title={isSaved ? "Remove from Saved" : "Save Product"}
                aria-label="Save Product"
                style={{
                  background: isSaved ? "rgba(220,38,38,0.18)" : "transparent",
                  color: isSaved ? (isDark ? "#f87171" : "#dc2626") : isDark ? "#e4e4e7" : "#333",
                  border: isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.08)",
                  borderRadius: "50%",
                  width: "28px",
                  height: "28px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill={isSaved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              </motion.button>

              {/* Watchlist Button */}
              <motion.button
                onClick={() => toggleSaved(activeProductData, "watchlist")}
                title={isWatched ? "Remove from Watchlist" : "Add to Watchlist"}
                aria-label="Add to Watchlist"
                style={{
                  background: isWatched ? (isDark ? "rgba(59,35,20,0.55)" : "rgba(59,35,20,0.12)") : "transparent",
                  color: isWatched ? (isDark ? "#f8f3ed" : "#3b2314") : isDark ? "#e4e4e7" : "#333",
                  border: isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.08)",
                  borderRadius: "50%",
                  width: "28px",
                  height: "28px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill={isWatched ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </motion.button>

              {/* Description Button */}
              <motion.button
                onMouseEnter={handleDescEnter}
                onMouseLeave={handleDescLeave}
                style={{
                  background: showDescription ? (isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.1)") : "transparent",
                  color: isDark ? "#e4e4e7" : "#333",
                  border: isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.08)",
                  borderRadius: "16px",
                  padding: "0 10px",
                  height: "30px",
                  fontSize: "11px",
                  fontWeight: "500",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  whiteSpace: "nowrap",
                  transition: "background 0.2s ease",
                }}
                whileHover={{ scale: 1.03, backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)" }}
                whileTap={{ scale: 0.95 }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
                {tLabel(cmsConfig.buttons.description)}
              </motion.button>

              {/* Gallery Button - only if there are gallery images */}
              {hasGallery && (
                <motion.button
                  onMouseEnter={handleGalleryEnter}
                  onMouseLeave={handleGalleryLeave}
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  style={{
                    background: showGallery ? (isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.1)") : "transparent",
                    color: isDark ? "#e4e4e7" : "#333",
                    border: isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.08)",
                    borderRadius: "16px",
                    padding: "0 10px",
                    height: "30px",
                    fontSize: "11px",
                    fontWeight: "500",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    whiteSpace: "nowrap",
                    transition: "background 0.2s ease",
                  }}
                  whileHover={{ scale: 1.03, backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)" }}
                  whileTap={{ scale: 0.95 }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                  {tLabel(cmsConfig.buttons.gallery)}
                </motion.button>
              )}
            </motion.div>
          ) : isZoomedIn ? (
            /* ---------------- STATE 2: COMPACT (Zoomed In) ---------------- */
            <motion.div
              key="compact-mode"
              initial={{
                opacity: 0,
                scale: 0.5,
                filter: "blur(4px)",
              }}
              animate={{
                opacity: 1,
                scale: 1,
                filter: "blur(0px)",
              }}
              exit={{
                opacity: 0,
                scale: 0.5,
                filter: "blur(4px)",
              }}
              transition={{
                ...islandTransition,
                opacity: { duration: 0.2 },
              }}
              style={{ display: "flex" }}
            >
              <ControlButton
                icon="remove"
                onClick={() => setZoomTrigger("OUT")}
                label="Zoom Out"
                isDark={isDark}
              />
            </motion.div>
          ) : (
            /* ---------------- STATE 2: EXPANDED (Zoomed Out) ---------------- */
            <motion.div
              key="expanded-mode"
              initial={{
                opacity: 0,
                scale: 0.9,
                filter: "blur(4px)",
              }}
              animate={{
                opacity: 1,
                scale: 1,
                filter: "blur(0px)",
              }}
              exit={{
                opacity: 0,
                scale: 0.9,
                filter: "blur(4px)",
              }}
              transition={{
                ...islandTransition,
                opacity: { duration: 0.2 },
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <ControlButton
                icon="add"
                onClick={() =>
                  setZoomTrigger(CONFIG.zoomIn)
                }
                label="Zoom In"
                isDark={isDark}
              />

              {/* Vertical Divider */}
              <motion.div
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "16px" }}
                transition={{ delay: 0.1 }}
                style={{
                  width: "1px",
                  background: isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.08)",
                  margin: "0 1px",
                  boxShadow:
                    "0 0 1px rgba(255, 255, 255, 0.3)",
                }}
              />

              {/* Collection Tabs Group */}
              <div style={{ display: "flex", gap: "2px" }}>
                {collections.map((name, index) => {
                  const isActive =
                    currentCollection === index;
                  return (
                    <TabButton
                      key={name}
                      isActive={isActive}
                      isDark={isDark}
                      onClick={() => onSwitch(index)}
                    >
                      {tLabel(name)}
                    </TabButton>
                  );
                })}
              </div>

              {/* Nike Filters - only show when Nike collection is active (desktop only) */}
              {currentCollection === 0 && (
                <div className="desktop-filters">
                  {/* Vertical Divider */}
                  <motion.div
                    layout
                    initial={{ opacity: 0, scaleX: 0 }}
                    animate={{ opacity: 1, scaleX: 1 }}
                    transition={islandTransition}
                    style={{
                      width: "1px",
                      height: "16px",
                      background: isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.08)",
                      margin: "0 4px",
                      transformOrigin: "center",
                    }}
                  />

                  {/* Filter Chips */}
                  <motion.div
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={islandTransition}
                    style={{ display: "flex", gap: "4px" }}
                  >
                    {nikeFilters.map((filter) => (
                      <FilterChip
                        key={filter.id}
                        isActive={nikeFilter === filter.id}
                        isDark={isDark}
                        onClick={() => onFilterChange(filter.id)}
                        layoutGroup="desktop"
                      >
                        {filter.label}
                      </FilterChip>
                    ))}
                  </motion.div>
                </div>
              )}

            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Recommended keyword match bar - appears above main bar when Recommended tab is active */}
      <AnimatePresence>
        {currentCollection === SECTION_IDX.RECOMMENDED && !isZoomedIn && !hasActiveSelection && (
          <motion.div
            key="recommended-keyword-bar"
            initial={{ opacity: 0, y: isTopSlot ? -10 : 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: isTopSlot ? -10 : 12, scale: 0.97 }}
            transition={islandTransition}
            style={{
              position: "absolute",
              ...(isTopSlot ? { top: "46px" } : { bottom: "46px" }),
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
              pointerEvents: "none",
              padding: "0 12px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: "6px",
                maxWidth: "min(620px, calc(100vw - 24px))",
                background: "rgba(255, 255, 255, 0.9)",
                backdropFilter: "blur(32px) saturate(180%)",
                WebkitBackdropFilter: "blur(32px) saturate(180%)",
                borderRadius: "16px",
                border: "1px solid rgba(59, 35, 20, 0.14)",
                boxShadow: "0 6px 24px rgba(0, 0, 0, 0.1)",
                padding: "6px 10px",
                pointerEvents: "auto",
                fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
              }}
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = recInput.trim();
                  if (!clean || !onAddRecommendedQuery) return;
                  onAddRecommendedQuery(clean);
                  setRecInput("");
                }}
                style={{ display: "flex", alignItems: "center", gap: "5px" }}
              >
                <input
                  type="text"
                  value={recInput}
                  onChange={(e) => setRecInput(e.target.value)}
                  placeholder="Search interest (e.g. straw, leather, sandals)..."
                  aria-label="Add interest keyword for recommended products"
                  style={{
                    width: "215px",
                    maxWidth: "52vw",
                    padding: "4px 9px",
                    borderRadius: "10px",
                    border: "1px solid rgba(0,0,0,0.14)",
                    background: "#fff",
                    fontSize: "11px",
                    color: "#111",
                    outline: "none",
                  }}
                />
                <button
                  type="submit"
                  style={{
                    padding: "4px 9px",
                    borderRadius: "10px",
                    border: "none",
                    background: "#3b2314",
                    color: "#fff",
                    fontSize: "11px",
                    fontWeight: "600",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  Match
                </button>
              </form>

              {recommendedKeywords.length > 0 && (
                <div style={{ display: "flex", alignItems: "center", gap: "4px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "10.5px", color: "#666", fontWeight: "600" }}>
                    {hasRecommendedMatches ? "Matched:" : "Interests:"}
                  </span>
                  {recommendedKeywords.slice(0, 4).map((kw) => (
                    <span
                      key={kw}
                      style={{
                        fontSize: "10px",
                        fontWeight: "600",
                        color: "#3b2314",
                        background: "rgba(59,35,20,0.08)",
                        borderRadius: "999px",
                        padding: "2px 7px",
                      }}
                    >
                      {kw}
                    </span>
                  ))}
                  {onClearRecommendedQuery && (
                    <button
                      type="button"
                      onClick={onClearRecommendedQuery}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "#dc2626",
                        fontSize: "10.5px",
                        fontWeight: "600",
                        cursor: "pointer",
                        padding: "2px 4px",
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Nike Filters - appears above main bar */}
      <AnimatePresence>
        {currentCollection === 0 && !isZoomedIn && !hasActiveSelection && (
          <motion.div
            className="mobile-filters"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={islandTransition}
            style={{
              position: "absolute",
              ...(isTopSlot ? { top: "48px" } : { bottom: "48px" }),
              left: 0,
              right: 0,
              display: "none", // Hidden by default, shown on mobile via CSS
              justifyContent: "center",
              pointerEvents: "none",
            }}
          >
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  background: isDark ? "rgba(22, 22, 28, 0.9)" : "rgba(255, 255, 255, 0.85)",
                  backdropFilter: "blur(40px) saturate(200%)",
                  WebkitBackdropFilter: "blur(40px) saturate(200%)",
                  borderRadius: "20px",
                  border: isDark ? "1px solid rgba(255, 255, 255, 0.14)" : "1px solid rgba(255, 255, 255, 0.3)",
                  boxShadow: isDark ? "0 8px 24px rgba(0, 0, 0, 0.45)" : "0 4px 20px rgba(0, 0, 0, 0.08)",
                  padding: "6px 8px",
                  gap: "4px",
                  pointerEvents: "auto",
                }}
              >
                {nikeFilters.map((filter) => (
                  <FilterChip
                    key={`mobile-${filter.id}`}
                    isActive={nikeFilter === filter.id}
                    isDark={isDark}
                    onClick={() => onFilterChange(filter.id)}
                    layoutGroup="mobile"
                  >
                    {filter.label}
                  </FilterChip>
                ))}
              </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Responsive scaling for shorter viewports (tablets) and mobile */}
      <style>{`
        .desktop-filters {
          display: flex;
          align-items: center;
        }
        .mobile-filters {
          display: none !important;
        }
        .control-bar-island::-webkit-scrollbar {
          display: none;
        }
        /* Desktop non-overlapping footer lanes (keeps mobile <= 820px completely intact) */
        @media (min-width: 1361px) {
          .control-bar-bottom.is-centered:not(.has-product-actions) {
            left: 380px !important;
            right: 325px !important;
          }
          .control-bar-bottom.is-centered:not(.has-product-actions) .control-bar-island {
            max-width: 100% !important;
          }
        }
        @media (min-width: 821px) and (max-width: 1360px) {
          .control-bar-bottom.is-centered:not(.has-product-actions) {
            left: 274px !important;
            right: 256px !important;
          }
          .control-bar-bottom.is-centered:not(.has-product-actions) .control-bar-island {
            max-width: 100% !important;
          }
        }
        @media (min-width: 821px) {
          .control-bar-bottom.has-product-actions {
            bottom: 72px !important;
            left: 16px !important;
            right: 16px !important;
          }
        }
        @media (max-height: 800px) and (min-width: 821px) {
          .control-bar-bottom:not(.has-product-actions) {
            bottom: 13px !important;
          }
          .control-bar-top {
            top: calc(var(--hbs-top-bar-offset, 28px) + 17px) !important;
          }
          .control-bar-island {
            height: 36px !important;
            border-radius: 18px !important;
            padding: 3px !important;
          }
        }
        @media (max-height: 650px) and (min-width: 821px) {
          .control-bar-bottom:not(.has-product-actions) {
            bottom: 12px !important;
          }
          .control-bar-island {
            height: 34px !important;
          }
        }
        @media (max-width: 820px) {
          .control-bar-bottom {
            bottom: 10px !important;
            left: 54px !important;
            right: 10px !important;
            align-items: center !important;
          }
          .control-bar-bottom .control-bar-island {
            max-width: calc(100vw - 66px) !important;
          }
        }
        @media (max-width: 768px) {
          .control-bar-bottom {
            bottom: 10px !important;
            left: 54px !important;
            right: 10px !important;
            align-items: center !important;
          }
          .control-bar-top {
            top: calc(var(--hbs-top-bar-offset, 28px) + 13px) !important;
            left: 56px !important;
            right: 56px !important;
            align-items: center !important;
          }
          .control-bar-island {
            height: 36px !important;
            padding: 3px !important;
          }
          .desktop-filters {
            display: none !important;
          }
          .mobile-filters {
            display: flex !important;
          }
        }
        @media (max-width: 480px) {
          .control-bar-bottom {
            bottom: 10px !important;
          }
          .control-bar-top {
            top: 14px !important;
          }
          .control-bar-island {
            height: 34px !important;
          }
          .control-button {
            width: 26px !important;
            height: 26px !important;
          }
          .tab-button {
            padding: 4px 8px !important;
            font-size: 10.5px !important;
          }
          .filter-chip {
            padding: 3px 7px !important;
            font-size: 10px !important;
          }
        }
      `}</style>
    </div>
  );
}

// --- Sub-components for cleaner code & isolated animations ---

function ControlButton({ onClick, icon, label, isDark = false }) {
  return (
    <motion.button
      layout="position" // Prevents icon distortion during resize
      onClick={onClick}
      className="control-button"
      whileHover={{
        scale: 1.05,
        backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)",
      }}
      whileTap={{ scale: 0.9 }}
      transition={{ duration: 0.2 }}
      style={{
        width: "28px",
        height: "28px",
        borderRadius: "50%",
        border: "none",
        background: "transparent",
        color: isDark ? "#f5f5f4" : "#111",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        outline: "none",
      }}
      aria-label={label}
    >
      {/* Simple SVG Icons instead of text for a sharper look */}
      {icon === "add" ? (
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="12" y1="5" x2="12" y2="19"></line>
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
      ) : (
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
      )}
    </motion.button>
  );
}

function TabButton({ children, isActive, isDark = false, onClick }) {
  return (
    <motion.button
      layout
      onClick={onClick}
      className="tab-button"
      style={{
        position: "relative",
        border: "none",
        background: "transparent",
        color: isActive ? (isDark ? "#ffffff" : "#000") : (isDark ? "#a1a1aa" : "#666"),
        padding: "4px 9px",
        borderRadius: "16px",
        fontSize: "11px",
        fontWeight: "600",
        cursor: "pointer",
        whiteSpace: "nowrap",
        zIndex: 1,
        transition: "color 0.2s ease",
      }}
    >
      {children}
      {isActive && (
        <motion.div
          layoutId="activeTabIndicator"
          transition={islandTransition}
          style={{
            position: "absolute",
            inset: 0,
            background: isDark ? "rgba(59, 35, 20, 0.88)" : "rgba(255, 255, 255, 0.6)",
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
            borderRadius: "20px",
            border: isDark ? "1px solid rgba(214, 184, 156, 0.35)" : "1px solid rgba(255, 255, 255, 0.4)",
            boxShadow: isDark
              ? "0 2px 10px rgba(0,0,0,0.45)"
              : "0 2px 8px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255, 255, 255, 0.6)",
            zIndex: -1,
          }}
        />
      )}
    </motion.button>
  );
}

function FilterChip({ children, isActive, isDark = false, onClick, layoutGroup = "default" }) {
  return (
    <motion.button
      layout
      onClick={onClick}
      className="filter-chip"
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.95 }}
      transition={islandTransition}
      style={{
        position: "relative",
        border: "none",
        background: "transparent",
        color: isActive ? "#fff" : (isDark ? "#d4d4d8" : "#555"),
        padding: "3px 8px",
        borderRadius: "12px",
        fontSize: "10.5px",
        fontWeight: "500",
        cursor: "pointer",
        whiteSpace: "nowrap",
        zIndex: 1,
      }}
    >
      {/* Animated background pill */}
      {isActive && (
        <motion.div
          layoutId={`activeFilterIndicator-${layoutGroup}`}
          transition={islandTransition}
          style={{
            position: "absolute",
            inset: 0,
            background: isDark ? "#3b2314" : "rgba(0, 0, 0, 0.85)",
            borderRadius: "14px",
            zIndex: -1,
          }}
        />
      )}
      {!isActive && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.05)",
            borderRadius: "14px",
            zIndex: -1,
          }}
        />
      )}
      {children}
    </motion.button>
  );
}

const qtyBtnStyle = {
  width: "26px",
  height: "24px",
  border: "none",
  borderRadius: "7px",
  background: "#fff",
  cursor: "pointer",
  fontSize: "14px",
  fontWeight: "700",
  color: "#111",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  lineHeight: 1,
};

const miniQtyBtnStyle = {
  width: "20px",
  height: "20px",
  border: "none",
  borderRadius: "6px",
  background: "#fff",
  cursor: "pointer",
  fontSize: "12px",
  fontWeight: "700",
  color: "#111",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  lineHeight: 1,
};
