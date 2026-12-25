// src/components/grid/ShoeGrid.jsx
import React, {
    useMemo,
    useState,
    useEffect,
    useRef,
    useCallback,
    Suspense,
} from "react";
import { Canvas } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { Leva } from "leva";
// --- REAL DATA IMPORT ---
import initialShoes from "../../../backend/bags.json";
import { sortProductsNewestFirst } from "@/lib/productVariations";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";
import {
    SECTION_IDX,
    SMART_COLLECTION_NAMES,
    readBrowserInterestKeywords,
    addBrowserInterestKeywords,
    clearBrowserInterestKeywords,
    extractAccountKeywords,
    getBestSellers,
    getNewlyListed,
    getRecommendedProducts,
} from "@/lib/smartCollections";
import { DEFAULT_CONFIG, CONFIG, sanitizeGridConfig, applyGridConfig } from "./gridConfig";
import { rigState, calculateGridDimensions, EMPTY_COLORS, matchesFilter } from "./gridState";
import { StudioLevaControls } from "./useGridConfig";
import { Rig } from "./Rig";
import { GridCanvas } from "./GridCanvas";
import { UnifiedControlBar } from "../GridUI";
import Header from "../Header";
import FooterLeftNav from "../FooterLeftNav";
import FooterNav from "../FooterNav";
import MobileMenus from "../MobileMenus";
import ContactModal from "../ContactModal";
import GalleryLightbox from "../GalleryLightbox";
import { TopologyBackground } from "../TopologyBackground";
import { CollectionWatermark } from "../CollectionWatermark";
import {
    DEFAULT_LAYOUT,
    sanitizeLayout,
    SLOT_POSITION_CSS,
    DEFAULT_BUTTON_COLORS,
    sanitizeButtonColors,
    buildButtonColorCss,
} from "@/lib/layoutConfig";
import "../HoloCardMaterial"; // Registers <holoCardMaterial /> with R3F
import Link from "next/link";

// --- IMAGEKIT WEBP OPTIMIZATION HELPER ---
const toOptimizedWebp = (url) => {
    if (!url) return "";
    if (
        url.startsWith("/api/") ||
        url.includes("ik.imagekit.io") ||
        url.includes("cdn.faire.com") ||
        (url.startsWith("http") && !url.includes("handmadebestseller.com"))
    ) {
        return url;
    }
    const cleanPath = url
        .replace("https://www.handmadebestseller.com", "")
        .replace("https://handmadebestseller.com", "");
    const formattedPath = cleanPath.startsWith("/") ? cleanPath : "/" + cleanPath;
    return `https://ik.imagekit.io/76nq6a6sq${formattedPath}?tr=w-800,f-webp,q-80`;
};

// Filter out draft products, sort newest-first, and optimize initial WebP items
const optimizedInitialShoes = sortProductsNewestFirst(
    initialShoes.filter((shoe) => shoe.status !== "draft")
).map((shoe) => ({
    ...shoe,
    image_url: toOptimizedWebp(shoe.image_url),
    gallery: Array.isArray(shoe.gallery)
        ? shoe.gallery.map(toOptimizedWebp)
        : [toOptimizedWebp(shoe.image_url)],
}));

const computeProductsSig = (list) =>
    JSON.stringify(
        list.map((p) => [
            p.id || "",
            p.title,
            p.sku,
            p.price,
            p.image_url,
            p.brand,
            p.gallery?.length || 0,
            p.updatedAt || "",
            p.createdAt || "",
            p.variations?.sizes?.length || 0,
            p.variations?.colors?.length || 0,
            Boolean(p.variations?.hasPersonalization),
        ])
    );

const INITIAL_PRODUCTS_SIG = computeProductsSig(optimizedInitialShoes);

// --- PRELOAD INITIAL ABOVE-THE-FOLD TEXTURES ONLY (STAGGER REST AFTER MOUNT) ---
optimizedInitialShoes.slice(0, 12).forEach((shoe) => {
    if (shoe.image_url) useTexture.preload(shoe.image_url);
});

// --- MAIN EXPORT ---
export default function ShoeGrid({
    adminStudioMode = false,
    initialConfig = null,
    initialContent = null,
    onSaveConfig = null,
    savingConfig = false,
    saveStatus = null,
}) {
    const startingConfig = useMemo(
        () =>
            applyGridConfig(
                initialConfig
                    ? sanitizeGridConfig(initialConfig, DEFAULT_CONFIG)
                    : initialContent?.grid
                    ? sanitizeGridConfig(initialContent.grid, DEFAULT_CONFIG)
                    : DEFAULT_CONFIG
            ),
        // Only apply once on mount; live updates flow through gridSettings & handleStudioUpdate
        // eslint-disable-next-line react-hooks/exhaustive-deps
        []
    );

    const [isContactOpen, setIsContactOpen] = useState(false);
    const { isDark: storefrontDark, currency, currencyRates, tLabel, isRtl, brandName } = useStorefront();
    const isDark = adminStudioMode ? false : storefrontDark;
    const [products, setProducts] = useState(optimizedInitialShoes);
    const [galleryState, setGalleryState] = useState(null);
    const [initialZoom] = useState(startingConfig.zoomOut);
    const [currentZoom, setCurrentZoom] = useState(startingConfig.zoomOut);
    const [gridSettings, setGridSettings] = useState(startingConfig);
    const [studioPanelCollapsed, setStudioPanelCollapsed] = useState(false);
    const [studioUploadNotice, setStudioUploadNotice] = useState(null);
    const controlsApiRef = useRef(null);
    const savedBaselineRef = useRef(startingConfig);
    const uploadNoticeTimerRef = useRef(null);
    const prevZoomRef = useRef(startingConfig.zoomOut);
    const prevActiveIdRef = useRef(null);
    const stageContainerRef = useRef(null);
    const slideCooldownRef = useRef(0);
    const wheelAccumRef = useRef(0);
    const wheelResetTimerRef = useRef(null);

    const handleUploadStatus = useCallback((type, message) => {
        setStudioUploadNotice({ type, message });
        if (uploadNoticeTimerRef.current) clearTimeout(uploadNoticeTimerRef.current);
        uploadNoticeTimerRef.current = setTimeout(() => {
            setStudioUploadNotice(null);
        }, 4000);
    }, []);

    // Stagger-preload remaining product textures smoothly after initial paint
    useEffect(() => {
        const remaining = optimizedInitialShoes.slice(12);
        if (remaining.length === 0) return;

        let cancelled = false;
        let idx = 0;
        let timerId = null;

        const loadBatch = () => {
            if (cancelled || idx >= remaining.length) return;
            const end = Math.min(idx + 8, remaining.length);
            for (let i = idx; i < end; i++) {
                if (remaining[i]?.image_url) useTexture.preload(remaining[i].image_url);
            }
            idx = end;
            if (idx < remaining.length) {
                timerId = setTimeout(loadBatch, 180);
            }
        };

        timerId = setTimeout(loadBatch, 250);
        return () => {
            cancelled = true;
            if (timerId) clearTimeout(timerId);
        };
    }, []);

    // Ensure camera zoom starts cleanly at the loaded zoomOut on mount
    useEffect(() => {
        if (window.innerWidth >= 768) {
            rigState.zoom = startingConfig.zoomOut;
        }
    }, [startingConfig.zoomOut]);

    // Callback fired whenever an admin drags any Leva slider inside /admin/studio
    const handleStudioUpdate = useCallback((nextConfig) => {
        setGridSettings(nextConfig);
        if (window.innerWidth >= 768 && rigState.activeId === null && rigState.zoom > nextConfig.zoomIn + 1) {
            rigState.zoom = nextConfig.zoomOut;
        }
    }, []);

    // Track active selection state and active product data
    const [hasActiveSelection, setHasActiveSelection] = useState(false);
    const [activeProductData, setActiveProductData] = useState(null);
    const isZoomedIn = currentZoom <= CONFIG.zoomIn + 0.5;

    // Responsive viewport tracking for mobile edge-to-edge grid fitting
    const [viewport, setViewport] = useState({ width: 1280, height: 800, ready: false });
    useEffect(() => {
        const updateViewport = () => {
            setViewport({ width: window.innerWidth, height: window.innerHeight, ready: true });
        };
        updateViewport();
        window.addEventListener("resize", updateViewport);
        return () => window.removeEventListener("resize", updateViewport);
    }, []);

    const isMobileViewport = viewport.ready && viewport.width < 768 && !adminStudioMode;
    const effectiveGridSettings = useMemo(() => {
        if (!isMobileViewport) return gridSettings;
        const mobileCols = viewport.width < 540 ? 2 : 3;
        return {
            ...gridSettings,
            gridCols: mobileCols,
            // Slightly tighter curvature on narrow mobile columns so edges stay aligned straight
            curvatureStrength: Math.min(gridSettings.curvatureStrength, 0.008),
        };
    }, [isMobileViewport, viewport.width, gridSettings]);

    const { customer, orders } = useCustomer();

    // Filter state for Footwear collection + smart collection interest signals
    const [nikeFilter, setNikeFilter] = useState("all");
    const [colorFilter, setColorFilter] = useState(EMPTY_COLORS);
    const [browserKeywords, setBrowserKeywords] = useState([]);
    const [reviewCounts, setReviewCounts] = useState({});

    useEffect(() => {
        const kw = readBrowserInterestKeywords();
        if (kw.length > 0) {
            Promise.resolve().then(() => setBrowserKeywords(kw));
        }
        let cancelled = false;
        fetch("/api/reviews")
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (cancelled || !Array.isArray(d?.reviews)) return;
                const counts = {};
                for (const rev of d.reviews) {
                    const pid = String(rev?.productId || "").trim().toLowerCase();
                    const titleKey = String(rev?.productTitle || "").trim().toLowerCase();
                    if (pid) counts[pid] = (counts[pid] || 0) + 1;
                    if (titleKey) counts[titleKey] = (counts[titleKey] || 0) + 1;
                }
                setReviewCounts(counts);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    const combinedInterestKeywords = useMemo(() => {
        const acctKw = extractAccountKeywords(customer, orders);
        const seen = new Set();
        const out = [];
        for (const k of [...browserKeywords, ...acctKw]) {
            const clean = String(k || "").trim().toLowerCase();
            if (!clean || seen.has(clean)) continue;
            seen.add(clean);
            out.push(clean);
        }
        return out;
    }, [browserKeywords, customer, orders]);

    // Collections - Footwear, Bags & Backpacks, Baskets & Decor, All, Best sellers, Newly listed, Recommended
    const bestSellersList = useMemo(
        () => getBestSellers(products, reviewCounts, 24),
        [products, reviewCounts]
    );
    const newlyListedList = useMemo(
        () => getNewlyListed(products, 24),
        [products]
    );
    const recommendedResult = useMemo(
        () => getRecommendedProducts(products, combinedInterestKeywords, bestSellersList, 24),
        [products, combinedInterestKeywords, bestSellersList]
    );

    const collectionsData = useMemo(() => {
        const footwear = products.filter((s) => s.brand === "Moroccan Footwear");
        const bags = products.filter((s) => s.brand === "Moroccan Bags");
        const decor = products.filter((s) => s.brand === "Moroccan Home");
        const all = [...products];
        return [footwear, bags, decor, all, bestSellersList, newlyListedList, recommendedResult.items];
    }, [products, bestSellersList, newlyListedList, recommendedResult.items]);

    // Default Home Page = All Products (index 3)
    const [gridLayers, setGridLayers] = useState(() => [
        {
            id: "init",
            items: optimizedInitialShoes,
            mode: "enter",
            startTime: 0,
        },
    ]);
    const [activeCollectionIdx, setActiveCollectionIdx] = useState(3);
    const activeCollectionIdxRef = useRef(3);
    useEffect(() => {
        activeCollectionIdxRef.current = activeCollectionIdx;
    }, [activeCollectionIdx]);

    const handleAddRecommendedQuery = useCallback(
        (rawQuery) => {
            const nextKw = addBrowserInterestKeywords(rawQuery);
            setBrowserKeywords(nextKw);
            if (activeCollectionIdxRef.current === SECTION_IDX.RECOMMENDED) {
                const acctKw = extractAccountKeywords(customer, orders);
                const merged = Array.from(new Set([...nextKw, ...acctKw]));
                const nextRec = getRecommendedProducts(products, merged, bestSellersList, 24);
                setGridLayers((prev) =>
                    prev.map((layer, idx) =>
                        idx === prev.length - 1 ? { ...layer, items: nextRec.items } : layer
                    )
                );
                rigState.activeId = null;
                rigState.target.set(0, 0, 0);
            }
        },
        [customer, orders, products, bestSellersList]
    );

    const handleClearRecommendedQuery = useCallback(() => {
        clearBrowserInterestKeywords();
        setBrowserKeywords([]);
        if (activeCollectionIdxRef.current === SECTION_IDX.RECOMMENDED) {
            const acctKw = extractAccountKeywords(customer, orders);
            const nextRec = getRecommendedProducts(products, acctKw, bestSellersList, 24);
            setGridLayers((prev) =>
                prev.map((layer, idx) =>
                    idx === prev.length - 1 ? { ...layer, items: nextRec.items } : layer
                )
            );
            rigState.activeId = null;
            rigState.target.set(0, 0, 0);
        }
    }, [customer, orders, products, bestSellersList]);

    const [layoutConfig, setLayoutConfig] = useState(() =>
        initialContent?.layout ? sanitizeLayout(initialContent.layout) : DEFAULT_LAYOUT
    );
    const [buttonColors, setButtonColors] = useState(() =>
        initialContent?.buttonColors ? sanitizeButtonColors(initialContent.buttonColors) : DEFAULT_BUTTON_COLORS
    );
    const [headerLogoUrl, setHeaderLogoUrl] = useState(
        () => initialContent?.header?.logoUrl || "/logo.jpg"
    );
    const [cmsConfig, setCmsConfig] = useState(() => initialContent || null);

    // Load saved CMS grid, layout slots, button colors, header logo & physics settings if not provided via SSR
    useEffect(() => {
        if (initialContent) return;
        let cancelled = false;
        fetch("/api/admin/content", { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (cancelled || !data) return;
                setCmsConfig(data);
                if (data.layout) {
                    setLayoutConfig(sanitizeLayout(data.layout));
                }
                if (data.buttonColors) {
                    setButtonColors(sanitizeButtonColors(data.buttonColors));
                }
                if (data.header?.logoUrl) {
                    setHeaderLogoUrl(data.header.logoUrl);
                }
                if (!adminStudioMode && data.grid) {
                    const nextGrid = applyGridConfig(data.grid);
                    setGridSettings(nextGrid);
                    if (window.innerWidth >= 768 && rigState.activeId === null) {
                        rigState.zoom = nextGrid.zoomOut;
                        prevZoomRef.current = nextGrid.zoomOut;
                        setCurrentZoom(nextGrid.zoomOut);
                    }
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [adminStudioMode, initialContent]);

    // Refresh products from live API so admin edits, deletes, drafts & uploads appear without rebuilding
    useEffect(() => {
        let cancelled = false;
        fetch("/api/products", { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : null))
            .then((liveProducts) => {
                if (cancelled || !Array.isArray(liveProducts)) return;

                const activeLive = sortProductsNewestFirst(
                    liveProducts.filter((p) => p.status !== "draft")
                );
                const optimizedLive = activeLive.map((p) => ({
                    ...p,
                    image_url: toOptimizedWebp(p.image_url),
                    gallery: Array.isArray(p.gallery)
                        ? p.gallery.map(toOptimizedWebp)
                        : [toOptimizedWebp(p.image_url)],
                }));

                const nextSig = computeProductsSig(optimizedLive);
                if (INITIAL_PRODUCTS_SIG === nextSig) return;

                optimizedLive.slice(0, 12).forEach((p) => {
                    if (p.image_url) useTexture.preload(p.image_url);
                });

                setProducts(optimizedLive);
                setGridLayers((prev) => {
                    const last = prev[prev.length - 1];
                    if (!last) return prev;
                    const footwear = optimizedLive.filter((s) => s.brand === "Moroccan Footwear");
                    const bags = optimizedLive.filter((s) => s.brand === "Moroccan Bags");
                    const decor = optimizedLive.filter((s) => s.brand === "Moroccan Home");
                    const liveBest = getBestSellers(optimizedLive, reviewCounts, 24);
                    const liveNew = getNewlyListed(optimizedLive, 24);
                    const liveRec = getRecommendedProducts(optimizedLive, combinedInterestKeywords, liveBest, 24).items;
                    const byIdx = [footwear, bags, decor, optimizedLive, liveBest, liveNew, liveRec];
                    const nextItems = byIdx[activeCollectionIdxRef.current] ?? optimizedLive;
                    return prev.map((layer, idx) =>
                        idx === prev.length - 1 ? { ...layer, items: nextItems } : layer
                    );
                });
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Track active selection & zoom transitions ONLY when values actually change (zero idle re-renders)
    const activeLayerItems = gridLayers[gridLayers.length - 1]?.items;
    useEffect(() => {
        const interval = setInterval(() => {
            const zoomNow = rigState.zoom;
            const wasZoomedIn = prevZoomRef.current <= CONFIG.zoomIn + 0.5;
            const nowZoomedIn = zoomNow <= CONFIG.zoomIn + 0.5;
            if (wasZoomedIn !== nowZoomedIn || Math.abs(zoomNow - prevZoomRef.current) > 0.25) {
                prevZoomRef.current = zoomNow;
                setCurrentZoom(zoomNow);
            }

            const activeIdNow = rigState.activeId;
            if (activeIdNow !== prevActiveIdRef.current) {
                prevActiveIdRef.current = activeIdNow;
                const isActive = activeIdNow !== null;
                setHasActiveSelection(isActive);
                if (isActive && activeLayerItems && activeIdNow < activeLayerItems.length) {
                    const picked = activeLayerItems[activeIdNow];
                    setActiveProductData(picked);
                    if (picked?.title) {
                        const updatedKw = addBrowserInterestKeywords(picked.title);
                        setBrowserKeywords(updatedKw);
                    }
                } else {
                    setActiveProductData(null);
                }
            }
        }, 50);
        return () => clearInterval(interval);
    }, [activeLayerItems]);

    const handleCollectionSwitch = (index) => {
        if (index === activeCollectionIdx) return;
        const now = Date.now();
        setGridLayers((prev) => {
            const exitingLayers = prev.map((layer) =>
                layer.mode === "enter"
                    ? { ...layer, mode: "exit", startTime: now }
                    : layer
            );
            const newLayer = {
                id: `grid-${index}-${now}`,
                items: collectionsData[index],
                mode: "enter",
                startTime: now,
            };
            return [...exitingLayers, newLayer];
        });
        setActiveCollectionIdx(index);
        setNikeFilter("all");
        setColorFilter(EMPTY_COLORS);
        if (isMobileViewport) {
            const nextItems = collectionsData[index] || [];
            const nextDims = calculateGridDimensions(nextItems.length, effectiveGridSettings);
            const stageH = Math.max(280, viewport.height - 62 - 56);
            const aspect = Math.max(0.35, viewport.width / stageH);
            const tanHalf = Math.tan(((45 * Math.PI) / 180) / 2);
            const fitZ = Math.max(18, (nextDims.width * 1.07) / (2 * tanHalf * aspect));
            const visibleH = 2 * tanHalf * fitZ;
            const topY = nextDims.height > visibleH ? -(nextDims.height - visibleH) / 2 : 0;
            rigState.zoom = fitZ;
            rigState.target.set(0, topY, 0);
        } else {
            rigState.target.set(0, 0, 0);
        }
        rigState.activeId = null;

        setTimeout(() => {
            setGridLayers((prev) =>
                prev.filter((layer) => layer.mode === "enter")
            );
        }, CONFIG.cleanupTimeout);
    };

    const handleCollectionSwitchRef = useRef(handleCollectionSwitch);
    const collectionsDataRef = useRef(collectionsData);
    const activeLayerItemsRef = useRef(activeLayerItems);
    const galleryOpenRef = useRef(false);
    const contactOpenRef = useRef(false);
    useEffect(() => {
        handleCollectionSwitchRef.current = handleCollectionSwitch;
        collectionsDataRef.current = collectionsData;
        activeLayerItemsRef.current = activeLayerItems;
        galleryOpenRef.current = Boolean(galleryState);
        contactOpenRef.current = Boolean(isContactOpen);
    });

    // Scroll / swipe slide navigation:
    // - When a product is open (rigState.activeId !== null): slide to next/previous product
    // - When browsing a collection (rigState.activeId === null): slide to next/previous collection
    useEffect(() => {
        if (adminStudioMode) return;
        const stageEl = stageContainerRef.current;
        if (!stageEl) return;

        const isOverlayBlocking = () => {
            if (galleryOpenRef.current || contactOpenRef.current) return true;
            if (document.querySelector('[data-hbs-modal-blocking="true"]')) return true;
            if (document.querySelector(".gl-backdrop")) return true;
            return false;
        };

        const stepProduct = (dir) => {
            const items = activeLayerItemsRef.current || [];
            if (items.length <= 1 || rigState.activeId === null) return;
            const total = items.length;
            const nextId = (rigState.activeId + dir + total) % total;
            rigState.activeId = nextId;
        };

        const stepCollection = (dir) => {
            const cols = collectionsDataRef.current || [];
            if (cols.length <= 1) return;
            const current = activeCollectionIdxRef.current;
            for (let step = 1; step <= cols.length; step++) {
                const candidate = (current + dir * step + cols.length) % cols.length;
                if (Array.isArray(cols[candidate]) && cols[candidate].length > 0) {
                    if (candidate !== current) {
                        handleCollectionSwitchRef.current?.(candidate);
                    }
                    break;
                }
            }
        };

        const onWheel = (e) => {
            if (isOverlayBlocking()) return;
            if (e.ctrlKey || e.metaKey) return; // Allow browser pinch-zoom

            const absX = Math.abs(e.deltaX);
            const absY = Math.abs(e.deltaY);
            const delta = absX > absY ? e.deltaX : e.deltaY;
            if (Math.abs(delta) < 2) return;

            e.preventDefault();

            const now = Date.now();
            if (now < slideCooldownRef.current) return;

            wheelAccumRef.current += delta;
            if (wheelResetTimerRef.current) clearTimeout(wheelResetTimerRef.current);
            wheelResetTimerRef.current = setTimeout(() => {
                wheelAccumRef.current = 0;
            }, 180);

            const isProductOpen = rigState.activeId !== null;
            const threshold = isProductOpen ? 24 : 36;
            if (Math.abs(wheelAccumRef.current) < threshold) return;

            const dir = wheelAccumRef.current > 0 ? 1 : -1;
            wheelAccumRef.current = 0;

            if (isProductOpen) {
                slideCooldownRef.current = now + 380;
                stepProduct(dir);
            } else {
                slideCooldownRef.current = now + 720;
                stepCollection(dir);
            }
        };

        // Touch swipe support:
        // - Product open: vertical or horizontal swipe slides next/previous product
        // - Collection grid: horizontal swipe slides next/previous collection (keeps vertical pan intact on mobile)
        let touchStartX = 0;
        let touchStartY = 0;
        let touchActive = false;

        const onTouchStart = (e) => {
            if (e.touches.length !== 1 || isOverlayBlocking()) return;
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchActive = true;
        };

        const onTouchEnd = (e) => {
            if (!touchActive || isOverlayBlocking()) return;
            touchActive = false;
            const t = e.changedTouches?.[0];
            if (!t) return;
            const dx = t.clientX - touchStartX;
            const dy = t.clientY - touchStartY;
            const absX = Math.abs(dx);
            const absY = Math.abs(dy);
            const now = Date.now();
            if (now < slideCooldownRef.current) return;

            if (rigState.activeId !== null) {
                if (Math.max(absX, absY) >= 48) {
                    const dir = absX >= absY ? (dx < 0 ? 1 : -1) : (dy < 0 ? 1 : -1);
                    slideCooldownRef.current = now + 380;
                    stepProduct(dir);
                }
            } else if (absX >= 65 && absX > absY * 1.45) {
                const dir = dx < 0 ? 1 : -1;
                slideCooldownRef.current = now + 700;
                stepCollection(dir);
            }
        };

        const onKeyDown = (e) => {
            if (isOverlayBlocking()) return;
            const tag = document.activeElement?.tagName?.toLowerCase();
            if (tag === "input" || tag === "textarea" || tag === "select") return;
            if (rigState.activeId !== null) {
                if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                    e.preventDefault();
                    stepProduct(1);
                } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                    e.preventDefault();
                    stepProduct(-1);
                } else if (e.key === "Escape") {
                    rigState.activeId = null;
                }
            }
        };

        stageEl.addEventListener("wheel", onWheel, { passive: false });
        stageEl.addEventListener("touchstart", onTouchStart, { passive: true });
        stageEl.addEventListener("touchend", onTouchEnd, { passive: true });
        window.addEventListener("keydown", onKeyDown);

        return () => {
            stageEl.removeEventListener("wheel", onWheel);
            stageEl.removeEventListener("touchstart", onTouchStart);
            stageEl.removeEventListener("touchend", onTouchEnd);
            window.removeEventListener("keydown", onKeyDown);
            if (wheelResetTimerRef.current) clearTimeout(wheelResetTimerRef.current);
        };
    }, [adminStudioMode]);

    // Replay the enter/exit transition animation inside Admin Studio so motion sliders can be previewed live
    const handleReplayTransition = () => {
        const now = Date.now();
        const items = collectionsData[activeCollectionIdx] || products;
        rigState.activeId = null;
        rigState.target.set(0, 0, 0);
        setGridLayers([
            {
                id: `replay-exit-${now}`,
                items,
                mode: "exit",
                startTime: now,
            },
            {
                id: `replay-enter-${now}`,
                items,
                mode: "enter",
                startTime: now,
            },
        ]);
        setTimeout(() => {
            setGridLayers((prev) => prev.filter((layer) => layer.mode === "enter"));
        }, Math.max(CONFIG.cleanupTimeout, CONFIG.enterStaggerDelay + 400));
    };

    const handleResetToDefaults = () => {
        const defaults = applyGridConfig(DEFAULT_CONFIG);
        setGridSettings(defaults);
        if (controlsApiRef.current) {
            controlsApiRef.current.applyPreset(defaults);
        }
        rigState.activeId = null;
        rigState.target.set(0, 0, 0);
        if (window.innerWidth >= 768) {
            rigState.zoom = defaults.zoomOut;
        }
    };

    const handleRevertSaved = () => {
        const saved = applyGridConfig(savedBaselineRef.current);
        setGridSettings(saved);
        if (controlsApiRef.current) {
            controlsApiRef.current.applyPreset(saved);
        }
        rigState.activeId = null;
        rigState.target.set(0, 0, 0);
        if (window.innerWidth >= 768) {
            rigState.zoom = saved.zoomOut;
        }
    };

    const handleSaveStudio = async () => {
        if (!onSaveConfig) return;
        const ok = await onSaveConfig(gridSettings);
        if (ok) {
            savedBaselineRef.current = { ...gridSettings };
        }
    };

    const handleFilterChange = (filter) => {
        if (filter === nikeFilter) return;
        setNikeFilter(filter);
        rigState.activeId = null;
    };

    const handleZoomTrigger = useCallback((target) => {
        if (target === "OUT") {
            rigState.zoom = CONFIG.zoomOut;
            prevZoomRef.current = CONFIG.zoomOut;
            setCurrentZoom(CONFIG.zoomOut);
            rigState.target.set(0, 0, 0);
        } else if (typeof target === "number") {
            rigState.zoom = target;
            prevZoomRef.current = target;
            setCurrentZoom(target);
        }
    }, []);

    const activeLayer = gridLayers[gridLayers.length - 1];
    const filteredItemCount = useMemo(() => {
        if (activeCollectionIdx !== 0) return activeLayer.items.length;
        return activeLayer.items.filter((item) =>
            matchesFilter(item, nikeFilter, colorFilter)
        ).length;
    }, [activeLayer.items, activeCollectionIdx, nikeFilter, colorFilter]);

    const activeDims = useMemo(
        () => calculateGridDimensions(filteredItemCount, effectiveGridSettings),
        [filteredItemCount, effectiveGridSettings]
    );

    // Keep mobile camera tightly fitted edge-to-edge starting at the top row (zero horizontal pan)
    const mobileInitialCenteredRef = useRef(false);
    useEffect(() => {
        if (!viewport.ready) return;
        if (!isMobileViewport) {
            CONFIG.zoomOut = gridSettings.zoomOut;
            CONFIG.zoomIn = gridSettings.zoomIn;
            mobileInitialCenteredRef.current = false;
            return;
        }
        const stageH = Math.max(280, viewport.height - 62 - 56);
        const aspect = Math.max(0.35, viewport.width / stageH);
        const tanHalf = Math.tan(((45 * Math.PI) / 180) / 2);
        const fitZ = Math.max(
            18,
            (activeDims.width * 1.07) / (2 * tanHalf * aspect)
        );
        const mobileZoomIn = Math.max(9.5, Math.min(gridSettings.zoomIn, fitZ * 0.48));
        CONFIG.zoomOut = fitZ;
        CONFIG.zoomIn = mobileZoomIn;
        if (rigState.activeId === null) {
            rigState.zoom = fitZ;
            const visibleH = 2 * tanHalf * fitZ;
            const topY = activeDims.height > visibleH ? -(activeDims.height - visibleH) / 2 : 0;
            if (!mobileInitialCenteredRef.current) {
                rigState.target.set(0, topY, 0);
                rigState.current.set(0, topY, 0);
                mobileInitialCenteredRef.current = true;
            } else {
                rigState.target.x = 0;
            }
        }
    }, [isMobileViewport, viewport.ready, viewport.width, viewport.height, activeDims.width, activeDims.height, gridSettings.zoomOut, gridSettings.zoomIn]);

    return (
        <div
            style={{
                width: "100vw",
                height: "100vh",
                backgroundColor: isDark ? "#0a0a0c" : "#f0f0f0",
                position: "relative",
                overflow: "hidden",
                touchAction: "none",
                transition: "background-color 0.25s ease",
            }}
        >
            {/* Leva Control Panel: hidden for visitors, open & interactive in Admin Studio */}
            <Leva
                collapsed={adminStudioMode ? studioPanelCollapsed : true}
                hidden={!adminStudioMode}
                titleBar={{ title: "3D Grid & Motion Studio", filter: true }}
                theme={{
                    sizes: { rootWidth: "310px" },
                    colors: {
                        accent1: "#a855f7",
                        accent2: "#9333ea",
                        accent3: "#c084fc",
                        elevation1: "#141414",
                        elevation2: "#1e1e1e",
                        elevation3: "#2a2a2a",
                    },
                }}
            />
            {adminStudioMode && (
                <StudioLevaControls
                    initialConfig={startingConfig}
                    onUpdate={handleStudioUpdate}
                    controlsApiRef={controlsApiRef}
                    onUploadStatus={handleUploadStatus}
                />
            )}

            {/* Admin Studio Floating Bar (only inside /admin/studio) */}
            {adminStudioMode && (
                <div
                    className="admin-studio-toolbar"
                    style={{
                        position: "fixed",
                        top: "14px",
                        left: "16px",
                        zIndex: 1200,
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        flexWrap: "wrap",
                        background: "rgba(18, 18, 20, 0.92)",
                        backdropFilter: "blur(16px)",
                        border: "1px solid rgba(255,255,255,0.14)",
                        borderRadius: "12px",
                        padding: "8px 12px",
                        boxShadow: "0 12px 32px rgba(0,0,0,0.35)",
                        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
                        maxWidth: "calc(100vw - 340px)",
                    }}
                >
                    <Link
                        href="/admin/content"
                        style={{
                            color: "#e5e5e5",
                            textDecoration: "none",
                            fontSize: "12px",
                            fontWeight: 600,
                            padding: "6px 10px",
                            borderRadius: "8px",
                            background: "rgba(255,255,255,0.08)",
                            border: "1px solid rgba(255,255,255,0.12)",
                            whiteSpace: "nowrap",
                        }}
                    >
                        ← Back to Admin
                    </Link>

                    <button
                        type="button"
                        onClick={handleReplayTransition}
                        style={studioBtnStyle}
                    >
                        Replay Motion
                    </button>

                    <button
                        type="button"
                        onClick={handleRevertSaved}
                        style={studioBtnStyle}
                    >
                        Revert Saved
                    </button>

                    <button
                        type="button"
                        onClick={handleResetToDefaults}
                        style={studioBtnStyle}
                    >
                        Reset Defaults
                    </button>

                    <button
                        type="button"
                        onClick={() => setStudioPanelCollapsed((prev) => !prev)}
                        style={studioBtnStyle}
                    >
                        {studioPanelCollapsed ? "Show Controls" : "Hide Controls"}
                    </button>

                    <button
                        type="button"
                        onClick={handleSaveStudio}
                        disabled={savingConfig}
                        style={{
                            background: "#a855f7",
                            color: "#fff",
                            border: "none",
                            borderRadius: "8px",
                            padding: "7px 14px",
                            fontSize: "12px",
                            fontWeight: 700,
                            cursor: savingConfig ? "not-allowed" : "pointer",
                            opacity: savingConfig ? 0.7 : 1,
                            whiteSpace: "nowrap",
                        }}
                    >
                        {savingConfig ? "Saving..." : "Save Permanently"}
                    </button>

                    {(studioUploadNotice?.message || saveStatus?.message) && (() => {
                        const activeNotice = studioUploadNotice?.message ? studioUploadNotice : saveStatus;
                        return (
                            <span
                                style={{
                                    fontSize: "11.5px",
                                    fontWeight: 600,
                                    padding: "4px 9px",
                                    borderRadius: "6px",
                                    background:
                                        activeNotice.type === "error"
                                            ? "rgba(239,68,68,0.18)"
                                            : "rgba(34,197,94,0.18)",
                                    color:
                                        activeNotice.type === "error" ? "#fca5a5" : "#86efac",
                                    border:
                                        activeNotice.type === "error"
                                            ? "1px solid rgba(239,68,68,0.35)"
                                            : "1px solid rgba(34,197,94,0.35)",
                                }}
                            >
                                {activeNotice.message}
                            </span>
                        );
                    })()}
                </div>
            )}

            {!adminStudioMode && (
                <>
                    <Header layout={layoutConfig} logoUrl={headerLogoUrl} />
                    <ContactModal isOpen={isContactOpen} onClose={() => setIsContactOpen(false)} />
                </>
            )}

            <div
                ref={stageContainerRef}
                className={adminStudioMode ? "storefront-stage studio" : "storefront-stage"}
                dir="ltr"
                style={{
                    position: "absolute",
                    top: adminStudioMode ? 0 : "calc(var(--hbs-top-bar-offset, 28px) + 70px)",
                    bottom: adminStudioMode ? 0 : "62px",
                    left: 0,
                    right: 0,
                    zIndex: 1,
                    overflow: "hidden",
                    backgroundColor: isDark ? "#0a0a0c" : "#f0f0f0",
                    transition: "background-color 0.25s ease",
                }}
            >
                <Canvas
                    camera={{ position: [0, 0, initialZoom], fov: 45 }}
                    dpr={[1, 1.5]}
                    gl={{
                        antialias: true,
                        powerPreference: "high-performance",
                        toneMapping: THREE.NoToneMapping,
                    }}
                >
                    <Rig gridW={activeDims.width} gridH={activeDims.height} />
                    <TopologyBackground
                        isZoomedIn={isZoomedIn}
                        isDark={isDark}
                        color={gridSettings.bgColor}
                        opacity={gridSettings.bgOpacity}
                        speed={gridSettings.bgSpeed}
                        scale={gridSettings.bgScale}
                        lineThickness={gridSettings.bgLineThickness}
                        pattern={gridSettings.bgPattern}
                        imageUrl={gridSettings.bgImageUrl}
                        imageLayout={gridSettings.bgImageLayout}
                        imageTint={gridSettings.bgImageTint}
                        imageBlendMode={gridSettings.bgImageBlendMode}
                    />
                    <CollectionWatermark
                        title={tLabel(SMART_COLLECTION_NAMES[activeCollectionIdx] || "All Products")}
                        subtitle={
                            filteredItemCount > 0
                                ? `${brandName.toUpperCase()} · ${filteredItemCount}`
                                : brandName.toUpperCase()
                        }
                        isDark={isDark}
                        isRtl={isRtl}
                        isZoomedIn={isZoomedIn || hasActiveSelection}
                    />
                    <fog
                        attach="fog"
                        args={[
                            isDark ? "#0a0a0c" : "#f0f0f0",
                            gridSettings.fogNear,
                            gridSettings.fogFar,
                        ]}
                    />
                    <Suspense fallback={null}>
                        {gridLayers.map((layer) => (
                            <GridCanvas
                                key={layer.id}
                                items={layer.items}
                                gridVisible={layer.mode === "enter"}
                                transitionStartTime={layer.startTime}
                                interactive={layer.mode === "enter"}
                                filter={activeCollectionIdx === 0 ? nikeFilter : "all"}
                                colorFilter={activeCollectionIdx === 0 ? colorFilter : EMPTY_COLORS}
                                gridSettings={effectiveGridSettings}
                                isDark={isDark}
                                currency={currency}
                                currencyRates={currencyRates}
                                onOpenGallery={(product, startIdx = 0) =>
                                    setGalleryState({ product, index: startIdx })
                                }
                                galleryOpen={Boolean(galleryState)}
                            />
                        ))}
                    </Suspense>
                </Canvas>
            </div>
            <UnifiedControlBar
                currentCollection={activeCollectionIdx}
                onSwitch={handleCollectionSwitch}
                setZoomTrigger={handleZoomTrigger}
                isZoomedIn={isZoomedIn}
                hasActiveSelection={hasActiveSelection}
                activeProductData={activeProductData}
                nikeFilter={nikeFilter}
                onFilterChange={handleFilterChange}
                slot={adminStudioMode ? "bottom-center" : layoutConfig.categoryBar}
                initialCmsConfig={cmsConfig}
                recommendedKeywords={recommendedResult.matchedKeywords}
                hasRecommendedMatches={recommendedResult.hasMatches}
                onAddRecommendedQuery={handleAddRecommendedQuery}
                onClearRecommendedQuery={handleClearRecommendedQuery}
            />
            <GalleryLightbox
                product={galleryState?.product || null}
                initialIndex={galleryState?.index || 0}
                onClose={() => setGalleryState(null)}
            />
            {!adminStudioMode && (
                <>
                    <div
                        className="storefront-footer-bar"
                        aria-hidden="true"
                        style={{
                            position: "fixed",
                            bottom: 0,
                            left: 0,
                            right: 0,
                            height: "62px",
                            zIndex: 55,
                            background: isDark ? "rgba(12, 12, 16, 0.9)" : "rgba(240, 240, 240, 0.9)",
                            backdropFilter: "blur(14px)",
                            WebkitBackdropFilter: "blur(14px)",
                            borderTop: isDark
                                ? "1px solid rgba(255, 255, 255, 0.08)"
                                : "1px solid rgba(0, 0, 0, 0.06)",
                            pointerEvents: "none",
                            transition: "background 0.25s ease, border-color 0.25s ease",
                        }}
                    />
                    <FooterLeftNav
                        onChatClick={() => setIsContactOpen(true)}
                        slot={layoutConfig.customerActions}
                    />
                    <FooterNav
                        onContactClick={() => setIsContactOpen(true)}
                        collectionsData={collectionsData}
                        activeCollectionIdx={activeCollectionIdx}
                        onCollectionSwitch={handleCollectionSwitch}
                        slot={layoutConfig.storeNav}
                    />
                    <MobileMenus
                        onContactClick={() => setIsContactOpen(true)}
                        activeCollectionIdx={activeCollectionIdx}
                        onCollectionSwitch={handleCollectionSwitch}
                    />
                </>
            )}
            <style>{`
                ${buildButtonColorCss(buttonColors)}
                ${SLOT_POSITION_CSS}
                @media (max-width: 768px) {
                    .storefront-stage:not(.studio) {
                        top: calc(var(--hbs-top-bar-offset, 28px) + 62px) !important;
                        bottom: 56px !important;
                    }
                    .storefront-footer-bar {
                        height: 56px !important;
                    }
                }
                @media (max-width: 960px) {
                    .admin-studio-toolbar { max-width: calc(100vw - 32px) !important; }
                }
            `}</style>
        </div>
    );
}

const studioBtnStyle = {
    background: "rgba(255,255,255,0.08)",
    color: "#f5f5f5",
    border: "1px solid rgba(255,255,255,0.14)",
    borderRadius: "8px",
    padding: "6px 11px",
    fontSize: "12px",
    fontWeight: 500,
    cursor: "pointer",
    whiteSpace: "nowrap",
};