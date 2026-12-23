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
import ContactModal from "../ContactModal";
import GalleryLightbox from "../GalleryLightbox";
import { TopologyBackground } from "../TopologyBackground";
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
    const controlsApiRef = useRef(null);
    const savedBaselineRef = useRef(startingConfig);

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

    // Responsive zoom for mobile viewports (keeps admin desktop zoomOut intact)
    useEffect(() => {
        const updateResponsiveZoom = () => {
            const width = window.innerWidth;
            let newZoomOut;
            if (width < 480) {
                newZoomOut = Math.max(48, gridSettings.zoomOut);
            } else if (width < 768) {
                newZoomOut = Math.max(38, gridSettings.zoomOut);
            } else {
                newZoomOut = gridSettings.zoomOut;
            }
            if (width < 768) {
                CONFIG.zoomOut = newZoomOut;
                if (rigState.zoom > CONFIG.zoomIn + 2) {
                    rigState.zoom = newZoomOut;
                }
            } else {
                CONFIG.zoomOut = gridSettings.zoomOut;
            }
        };
        updateResponsiveZoom();
        window.addEventListener("resize", updateResponsiveZoom);
        return () => window.removeEventListener("resize", updateResponsiveZoom);
    }, [gridSettings.zoomOut]);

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

    // Load saved CMS grid, curve, physics, transition, fog & shader settings for regular visitors
    useEffect(() => {
        if (adminStudioMode) return;
        let cancelled = false;
        fetch("/api/admin/content", { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (cancelled || !data?.grid) return;
                const nextGrid = applyGridConfig(data.grid);
                setGridSettings(nextGrid);
                if (window.innerWidth >= 768 && rigState.activeId === null) {
                    rigState.zoom = nextGrid.zoomOut;
                    setCurrentZoom(nextGrid.zoomOut);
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
        rigState.target.set(0, 2, 0);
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
        rigState.target.set(0, 2, 0);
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
        rigState.target.set(0, 2, 0);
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
        rigState.target.set(0, 2, 0);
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
            rigState.target.set(0, 2, 0);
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
        () => calculateGridDimensions(filteredItemCount, gridSettings),
        [filteredItemCount, gridSettings]
    );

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

                    {saveStatus?.message && (
                        <span
                            style={{
                                fontSize: "11.5px",
                                fontWeight: 600,
                                padding: "4px 9px",
                                borderRadius: "6px",
                                background:
                                    saveStatus.type === "error"
                                        ? "rgba(239,68,68,0.18)"
                                        : "rgba(34,197,94,0.18)",
                                color:
                                    saveStatus.type === "error" ? "#fca5a5" : "#86efac",
                                border:
                                    saveStatus.type === "error"
                                        ? "1px solid rgba(239,68,68,0.35)"
                                        : "1px solid rgba(34,197,94,0.35)",
                            }}
                        >
                            {saveStatus.message}
                        </span>
                    )}
                </div>
            )}

            {!adminStudioMode && (
                <>
                    <Header
                        onContactClick={() => setIsContactOpen(true)}
                        collectionsData={collectionsData}
                        activeCollectionIdx={activeCollectionIdx}
                        onCollectionSwitch={handleCollectionSwitch}
                    />
                    <ContactModal isOpen={isContactOpen} onClose={() => setIsContactOpen(false)} />
                </>
            )}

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
                            gridSettings={gridSettings}
                            onOpenGallery={(product, startIdx = 0) =>
                                setGalleryState({ product, index: startIdx })
                            }
                            galleryOpen={Boolean(galleryState)}
                        />
                    ))}
                </Suspense>
            </Canvas>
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
            />
            <GalleryLightbox
                product={galleryState?.product || null}
                initialIndex={galleryState?.index || 0}
                onClose={() => setGalleryState(null)}
            />
            {!adminStudioMode && (
                <nav
                    className="policy-corner-links"
                    aria-label="Policies"
                    style={{
                        position: "fixed",
                        bottom: "20px",
                        left: "24px",
                        zIndex: 60,
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
                        fontSize: "11px",
                        letterSpacing: "0.04em",
                        color: "rgba(0,0,0,0.45)",
                    }}
                >
                    <Link href="/shipping-policy" style={{ color: "inherit", textDecoration: "none" }}>
                        Shipping
                    </Link>
                    <span>·</span>
                    <Link href="/return-policy" style={{ color: "inherit", textDecoration: "none" }}>
                        Returns
                    </Link>
                    <span>·</span>
                    <Link href="/privacy-policy" style={{ color: "inherit", textDecoration: "none" }}>
                        Privacy
                    </Link>
                </nav>
            )}
            <style>{`
                .policy-corner-links a:hover { color: rgba(0,0,0,0.9); }
                @media (max-width: 900px) {
                    .policy-corner-links { display: none !important; }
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