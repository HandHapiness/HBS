// src/components/grid/ShoeGrid.jsx
import React, {
    useMemo,
    useState,
    useEffect,
    useRef,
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
export default function ShoeGrid() {
    const [isContactOpen, setIsContactOpen] = useState(false);
    const [zoomTarget, setZoomTarget] = useState(null);
    const [products, setProducts] = useState(optimizedInitialShoes);
    const [galleryState, setGalleryState] = useState(null);
    const [initialZoom] = useState(DEFAULT_CONFIG.zoomOut);
    const [currentZoom, setCurrentZoom] = useState(rigState.zoom);
    const [gridSettings, setGridSettings] = useState({
        itemSize: DEFAULT_CONFIG.itemSize,
        gap: DEFAULT_CONFIG.gap,
        gridCols: DEFAULT_CONFIG.gridCols,
        titleFontSize: DEFAULT_CONFIG.titleFontSize,
        priceFontSize: DEFAULT_CONFIG.priceFontSize,
    });
    const controls = useGridConfig();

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

    // Responsive zoom for mobile viewports
    useEffect(() => {
        const updateResponsiveZoom = () => {
            const width = window.innerWidth;
            let newZoomOut;
            if (width < 480) {
                newZoomOut = 48;
            } else if (width < 768) {
                newZoomOut = 38;
            } else {
                newZoomOut = DEFAULT_CONFIG.zoomOut;
            }
            CONFIG.zoomOut = newZoomOut;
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

    // Load CMS grid settings (Product Card Size, Gap, Columns) from Admin Dashboard
    useEffect(() => {
        let cancelled = false;
        fetch("/api/admin/content", { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (cancelled || !data?.grid) return;
                const nextGrid = {
                    itemSize: Number(data.grid.itemSize) || DEFAULT_CONFIG.itemSize,
                    gap: Number(data.grid.gap ?? DEFAULT_CONFIG.gap),
                    gridCols: Number(data.grid.gridCols) || DEFAULT_CONFIG.gridCols,
                    titleFontSize: Number(data.grid.titleFontSize) || DEFAULT_CONFIG.titleFontSize,
                    priceFontSize: Number(data.grid.priceFontSize) || DEFAULT_CONFIG.priceFontSize,
                };
                CONFIG.itemSize = nextGrid.itemSize;
                CONFIG.gap = nextGrid.gap;
                CONFIG.gridCols = nextGrid.gridCols;
                CONFIG.titleFontSize = nextGrid.titleFontSize;
                CONFIG.priceFontSize = nextGrid.priceFontSize;
                setGridSettings(nextGrid);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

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
        () => calculateGridDimensions(filteredItemCount),
        // eslint-disable-next-line react-hooks/exhaustive-deps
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
            {/* View customization bar hidden */}
            <Leva collapsed={true} hidden={true} />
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
                <Rig gridW={activeDims.width} gridH={activeDims.height} />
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