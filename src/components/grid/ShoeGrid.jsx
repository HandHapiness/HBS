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
import MiniMap from "../MiniMap";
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

// --- PRELOAD ALL TEXTURES (WEBP ONLY) ---
optimizedInitialShoes.forEach((shoe) => {
    if (shoe.image_url) useTexture.preload(shoe.image_url);
});

// --- MAIN EXPORT ---
export default function ShoeGrid({
    adminStudioMode = false,
    initialConfig = null,
    onSaveConfig = null,
    savingConfig = false,
    saveStatus = null,
}) {
    const startingConfig = useMemo(
        () => applyGridConfig(initialConfig ? sanitizeGridConfig(initialConfig, DEFAULT_CONFIG) : DEFAULT_CONFIG),
        // Only apply once on mount; live updates flow through gridSettings & handleStudioUpdate
        // eslint-disable-next-line react-hooks/exhaustive-deps
        []
    );

    const [isContactOpen, setIsContactOpen] = useState(false);
    const [zoomTarget, setZoomTarget] = useState(null);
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

    const handleUploadStatus = useCallback((type, message) => {
        setStudioUploadNotice({ type, message });
        if (uploadNoticeTimerRef.current) clearTimeout(uploadNoticeTimerRef.current);
        uploadNoticeTimerRef.current = setTimeout(() => {
            setStudioUploadNotice(null);
        }, 4000);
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

    // Track zoom state for UI components
    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentZoom(rigState.zoom);
        }, 50);
        return () => clearInterval(interval);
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

    // Filter state for Footwear collection
    const [nikeFilter, setNikeFilter] = useState("all");
    const [colorFilter, setColorFilter] = useState(EMPTY_COLORS);

    // Collections - Footwear, Bags & Backpacks, Baskets & Decor, All
    const collectionsData = useMemo(() => {
        const footwear = products.filter((s) => s.brand === "Moroccan Footwear");
        const bags = products.filter((s) => s.brand === "Moroccan Bags");
        const decor = products.filter((s) => s.brand === "Moroccan Home");
        const all = [...products];
        return [footwear, bags, decor, all];
    }, [products]);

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

    const [layoutConfig, setLayoutConfig] = useState(DEFAULT_LAYOUT);
    const [buttonColors, setButtonColors] = useState(DEFAULT_BUTTON_COLORS);
    const [headerLogoUrl, setHeaderLogoUrl] = useState("/logo.jpg");

    // Load saved CMS grid, layout slots, button colors, header logo & physics settings
    useEffect(() => {
        let cancelled = false;
        fetch("/api/admin/content", { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (cancelled || !data) return;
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
                        setCurrentZoom(nextGrid.zoomOut);
                    }
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [adminStudioMode]);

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

                const prevSig = JSON.stringify(
                    optimizedInitialShoes.map((p) => [
                        p.title,
                        p.sku,
                        p.price,
                        p.image_url,
                        p.brand,
                        p.description,
                        p.gallery?.length || 0,
                        p.createdAt || "",
                        p.variations?.sizes?.length || 0,
                        p.variations?.colors?.length || 0,
                        Boolean(p.variations?.hasPersonalization),
                    ])
                );
                const nextSig = JSON.stringify(
                    optimizedLive.map((p) => [
                        p.title,
                        p.sku,
                        p.price,
                        p.image_url,
                        p.brand,
                        p.description,
                        p.gallery?.length || 0,
                        p.createdAt || "",
                        p.variations?.sizes?.length || 0,
                        p.variations?.colors?.length || 0,
                        Boolean(p.variations?.hasPersonalization),
                    ])
                );
                if (prevSig === nextSig) return;

                optimizedLive.forEach((p) => {
                    if (p.image_url) useTexture.preload(p.image_url);
                });

                setProducts(optimizedLive);
                setGridLayers((prev) => {
                    const last = prev[prev.length - 1];
                    if (!last) return prev;
                    const footwear = optimizedLive.filter((s) => s.brand === "Moroccan Footwear");
                    const bags = optimizedLive.filter((s) => s.brand === "Moroccan Bags");
                    const decor = optimizedLive.filter((s) => s.brand === "Moroccan Home");
                    const byIdx = [footwear, bags, decor, optimizedLive];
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
    }, []);

    // Track active product data
    useEffect(() => {
        const interval = setInterval(() => {
            const isActive = rigState.activeId !== null;
            setHasActiveSelection(isActive);
            if (isActive) {
                const currentItems = gridLayers[gridLayers.length - 1]?.items;
                if (currentItems && rigState.activeId < currentItems.length) {
                    setActiveProductData(currentItems[rigState.activeId]);
                }
            } else {
                setActiveProductData(null);
            }
        }, 16);
        return () => clearInterval(interval);
    }, [gridLayers]);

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

    useEffect(() => {
        if (zoomTarget === "OUT") {
            rigState.zoom = CONFIG.zoomOut;
            setCurrentZoom(CONFIG.zoomOut);
            rigState.target.set(0, 0, 0);
        } else if (typeof zoomTarget === "number") {
            rigState.zoom = zoomTarget;
            setCurrentZoom(zoomTarget);
        }
        setZoomTarget(null);
    }, [zoomTarget]);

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
                backgroundColor: "#f0f0f0",
                position: "relative",
                overflow: "hidden",
                touchAction: "none",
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
                className={adminStudioMode ? "storefront-stage studio" : "storefront-stage"}
                style={{
                    position: "absolute",
                    top: adminStudioMode ? 0 : "70px",
                    bottom: adminStudioMode ? 0 : "62px",
                    left: 0,
                    right: 0,
                    overflow: "hidden",
                    backgroundColor: "#f0f0f0",
                }}
            >
                <Canvas
                    camera={{ position: [0, 0, initialZoom], fov: 45 }}
                    dpr={[1, 2]}
                    gl={{
                        antialias: true,
                        toneMapping: THREE.NoToneMapping,
                    }}
                >
                    <Rig gridW={activeDims.width} gridH={activeDims.height} />
                    <TopologyBackground
                        isZoomedIn={isZoomedIn}
                        color={gridSettings.bgColor}
                        opacity={gridSettings.bgOpacity}
                        speed={gridSettings.bgSpeed}
                        scale={gridSettings.bgScale}
                        lineThickness={gridSettings.bgLineThickness}
                        pattern={gridSettings.bgPattern}
                        imageUrl={gridSettings.bgImageUrl}
                        imageLayout={gridSettings.bgImageLayout}
                        imageTint={gridSettings.bgImageTint}
                    />
                    <fog
                        attach="fog"
                        args={[
                            "#f0f0f0",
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
                                onOpenGallery={(product, startIdx = 0) =>
                                    setGalleryState({ product, index: startIdx })
                                }
                                galleryOpen={Boolean(galleryState)}
                            />
                        ))}
                    </Suspense>
                </Canvas>
            </div>
            <MiniMap
                gridDims={activeDims}
                rigState={rigState}
                config={CONFIG}
                totalItems={filteredItemCount}
                isZoomedIn={isZoomedIn}
            />
            <UnifiedControlBar
                currentCollection={activeCollectionIdx}
                onSwitch={handleCollectionSwitch}
                setZoomTrigger={setZoomTarget}
                isZoomedIn={isZoomedIn}
                hasActiveSelection={hasActiveSelection}
                activeProductData={activeProductData}
                nikeFilter={nikeFilter}
                onFilterChange={handleFilterChange}
                slot={adminStudioMode ? "bottom-center" : layoutConfig.categoryBar}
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
                            background: "rgba(240, 240, 240, 0.9)",
                            backdropFilter: "blur(14px)",
                            WebkitBackdropFilter: "blur(14px)",
                            borderTop: "1px solid rgba(0, 0, 0, 0.06)",
                            pointerEvents: "none",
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
                        top: 62px !important;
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