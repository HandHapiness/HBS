import React, {
    useMemo,
    useState,
    useEffect,
    Suspense,
} from "react";
import { Canvas } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { Leva } from "leva";
// --- REAL DATA IMPORT ---
import initialShoes from "../../../backend/bags.json";
import MiniMap from "../MiniMap";
import { DEFAULT_CONFIG, CONFIG } from "./gridConfig";
import { rigState, calculateGridDimensions, EMPTY_COLORS, matchesFilter } from "./gridState";
import { useGridConfig } from "./useGridConfig";
import { Rig } from "./Rig";
import { GridCanvas } from "./GridCanvas";
import { UnifiedControlBar } from "../GridUI";
import Header from "../Header";
import ContactModal from "../ContactModal";
import GalleryLightbox from "../GalleryLightbox";
import { TopologyBackground } from "../TopologyBackground";
import "../HoloCardMaterial"; // Registers <holoCardMaterial /> with R3F
import Link from "next/link";

// --- PRELOAD ALL TEXTURES ---
// This ensures all shoe images are cached before switching collections
initialShoes.forEach((shoe) => {
    if (shoe.image_url) useTexture.preload(shoe.image_url);
});

// --- MAIN EXPORT ---
export default function ShoeGrid() {
    const [isContactOpen, setIsContactOpen] = useState(false);
    const [galleryState, setGalleryState] = useState(null);
    const [products, setProducts] = useState(initialShoes);
    const [zoomTarget, setZoomTarget] = useState(null);
    const [initialZoom] = useState(DEFAULT_CONFIG.zoomOut);
    const [currentZoom, setCurrentZoom] = useState(
        rigState.zoom
    );
    const controls = useGridConfig();
    // Track zoom state for UI components
    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentZoom(rigState.zoom);
        }, 50); // Update every 50ms
        return () => clearInterval(interval);
    }, []);
    // Track active selection state and active product data
    const [hasActiveSelection, setHasActiveSelection] =
        useState(false);
    const [activeProductData, setActiveProductData] =
        useState(null);
    const isZoomedIn = currentZoom <= CONFIG.zoomIn + 0.5;

    // Responsive zoom for mobile viewports
    useEffect(() => {
        const updateResponsiveZoom = () => {
            const width = window.innerWidth;
            let newZoomOut;
            if (width < 480) {
                newZoomOut = 48; // Phone
            } else if (width < 768) {
                newZoomOut = 38; // Tablet portrait
            } else {
                newZoomOut = DEFAULT_CONFIG.zoomOut; // Desktop default (31)
            }
            CONFIG.zoomOut = newZoomOut;
            // Only update current zoom if we're in zoomed-out state
            if (rigState.zoom > CONFIG.zoomIn + 2) {
                rigState.zoom = newZoomOut;
                setCurrentZoom(newZoomOut);
            }
        };
        updateResponsiveZoom();
        window.addEventListener("resize", updateResponsiveZoom);
        return () => window.removeEventListener("resize", updateResponsiveZoom);
    }, []);

    // Filter state for Footwear collection
    const [nikeFilter, setNikeFilter] = useState("all"); // 'all' | 'sandals' | 'slippers'
    const [colorFilter, setColorFilter] = useState(EMPTY_COLORS); // [] = all, ['blue','green'] = blue OR green

    // Collections - Footwear, Bags & Backpacks, Baskets & Decor, All
    const collectionsData = useMemo(() => {
        const footwear = products.filter((s) => s.brand === "Moroccan Footwear");
        const bags = products.filter((s) => s.brand === "Moroccan Bags");
        const decor = products.filter((s) => s.brand === "Moroccan Home");
        const all = [...products]; // All products
        return [footwear, bags, decor, all];
    }, [products]);
    // --- Grid Stack State ---
    // Instead of one list of items, we keep a stack of "Rendered Layers".
    // This allows us to have one layer exiting and one layer entering simultaneously.
    // Initial grid uses Footwear collection (index 0)
    const [gridLayers, setGridLayers] = useState(() => [
        {
            id: "init",
            items: initialShoes.filter((s) => s.brand === "Moroccan Footwear"),
            mode: "enter", // 'enter' | 'exit'
            startTime: 0,
        },
    ]);
    const [activeCollectionIdx, setActiveCollectionIdx] =
        useState(0);

    // Refresh products from live API so bulk CSV uploads appear without rebuilding
    useEffect(() => {
        let cancelled = false;
        fetch("/api/products")
            .then((res) => (res.ok ? res.json() : null))
            .then((liveProducts) => {
                if (cancelled || !Array.isArray(liveProducts) || liveProducts.length === 0) return;
                const prevSig = JSON.stringify(initialShoes.map((p) => [p.title, p.sku, p.price, p.image_url, p.brand, p.description, p.gallery?.length || 0]));
                const nextSig = JSON.stringify(liveProducts.map((p) => [p.title, p.sku, p.price, p.image_url, p.brand, p.description, p.gallery?.length || 0]));
                if (prevSig === nextSig) return;
                liveProducts.forEach((p) => {
                    if (p.image_url) useTexture.preload(p.image_url);
                });
                setProducts(liveProducts);
                setGridLayers((prev) => {
                    const last = prev[prev.length - 1];
                    if (!last) return prev;
                    const footwear = liveProducts.filter((s) => s.brand === "Moroccan Footwear");
                    const bags = liveProducts.filter((s) => s.brand === "Moroccan Bags");
                    const decor = liveProducts.filter((s) => s.brand === "Moroccan Home");
                    const byIdx = [footwear, bags, decor, liveProducts];
                    const nextItems = byIdx[0].length > 0 || activeCollectionIdx !== 0
                        ? byIdx[activeCollectionIdx] || liveProducts
                        : liveProducts;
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
    // Track active product data (must be after gridLayers declaration)
    useEffect(() => {
        const interval = setInterval(() => {
            const isActive = rigState.activeId !== null;
            setHasActiveSelection(isActive);
            if (isActive) {
                // Find the active product from the current active layer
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
            // 1. Mark existing 'enter' layers as 'exit'
            const exitingLayers = prev.map((layer) =>
                layer.mode === "enter"
                    ? { ...layer, mode: "exit", startTime: now }
                    : layer
            );
            // 2. Add new 'enter' layer
            const newLayer = {
                id: `grid-${index}-${now}`, // Unique ID for key
                items: collectionsData[index],
                mode: "enter",
                startTime: now,
            };
            return [...exitingLayers, newLayer];
        });
        setActiveCollectionIdx(index);
        // Clear Nike filters when leaving Nike collection
        setNikeFilter("all");
        setColorFilter(EMPTY_COLORS);
        rigState.target.set(0, 2, 0);
        rigState.activeId = null;
        // 3. Cleanup old layers after transition time
        setTimeout(() => {
            setGridLayers((prev) =>
                prev.filter((layer) => layer.mode === "enter")
            );
        }, CONFIG.cleanupTimeout);
    };
    // Handle filter change (for Nike collection) - just update filter state
    // The grid will animate items in place
    const handleFilterChange = (filter) => {
        if (filter === nikeFilter) return;
        setNikeFilter(filter);
        rigState.activeId = null;
    };

    // Handle color filter change (accepts array of colors)
    const handleColorFilterChange = (colors) => {
        setColorFilter(colors.length > 0 ? colors : EMPTY_COLORS);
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
    // Determine active grid dimensions for the Rig
    // We use the dimensions of the LAST layer (the incoming one)
    const activeLayer = gridLayers[gridLayers.length - 1];
    // Calculate filtered item count for Nike collection
    const filteredItemCount = useMemo(() => {
        if (activeCollectionIdx !== 0)
            return activeLayer.items.length;
        return activeLayer.items.filter((item) =>
            matchesFilter(item, nikeFilter, colorFilter)
        ).length;
    }, [activeLayer.items, activeCollectionIdx, nikeFilter, colorFilter]);

    const activeDims = calculateGridDimensions(
        filteredItemCount
    );

    return (
        <div
            style={{
                width: "100vw",
                height: "100vh",
                backgroundColor: "#f0f0f0",
                position: "relative",
                overflow: "hidden",
                touchAction: "none", // Prevent mobile browser touch gestures
            }}
        >
            <Leva collapsed={true} hidden={false} />
            <Header
                onContactClick={() => setIsContactOpen(true)}
                collectionsData={collectionsData}
                activeCollectionIdx={activeCollectionIdx}
                onCollectionSwitch={handleCollectionSwitch}
            />
            <ContactModal isOpen={isContactOpen} onClose={() => setIsContactOpen(false)} />
            <Canvas
                camera={{ position: [0, 0, initialZoom], fov: 45 }}
                dpr={[1, 2]}
                gl={{
                    antialias: true,
                    toneMapping: THREE.NoToneMapping,
                }}
            >
                {/* Rig is now shared, based on the dimensions of the active grid */}
                <Rig
                    gridW={activeDims.width}
                    gridH={activeDims.height}
                />
                {/* Tech Background - geometric lines and crosshairs for CAD/architectural feel */}
                <TopologyBackground
                    isZoomedIn={isZoomedIn}
                    color={CONFIG.bgColor}
                    opacity={CONFIG.bgOpacity}
                    speed={CONFIG.bgSpeed}
                    scale={CONFIG.bgScale}
                    lineThickness={CONFIG.bgLineThickness}
                />
                <fog
                    attach="fog"
                    args={[
                        "#f0f0f0",
                        controls?.fogNear ?? DEFAULT_CONFIG.fogNear,
                        controls?.fogFar ?? DEFAULT_CONFIG.fogFar,
                    ]}
                />
                {/* Suspense boundary for texture loading */}
                <Suspense fallback={null}>
                    {/* Render all active layers (Entering + Exiting) */}
                    {gridLayers.map((layer, layerIdx) => (
                        <GridCanvas
                            key={layer.id} // Essential for React to treat them as different trees
                            items={layer.items}
                            gridVisible={layer.mode === "enter"}
                            transitionStartTime={layer.startTime}
                            interactive={layer.mode === "enter"} // Only entering grid is clickable
                            filter={
                                activeCollectionIdx === 0
                                    ? nikeFilter
                                    : "all"
                            }
                            colorFilter={
                                activeCollectionIdx === 0
                                    ? colorFilter
                                    : EMPTY_COLORS
                            }
                            onOpenGallery={(product, startIdx = 0) =>
                                setGalleryState({ product, index: startIdx })
                            }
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
            <style>{`
                .policy-corner-links a:hover { color: rgba(0,0,0,0.9); }
                @media (max-width: 900px) {
                    .policy-corner-links { display: none !important; }
                }
            `}</style>
        </div>
    );
}
