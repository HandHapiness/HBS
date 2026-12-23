// src/components/grid/ShoeTile.jsx
import React, {
    useRef,
    useMemo,
    useState,
    useLayoutEffect,
} from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture, Text } from "@react-three/drei";
import * as THREE from "three";
import { easing } from "maath";
import { CONFIG } from "./gridConfig";
import { rigState } from "./gridState";
import { CloseButton } from "../CloseButton";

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

// --- OPTIMIZED COMPONENT: SHOE TILE ---
export function ShoeTile({
    data,
    index,
    basePos,
    gridVisible,
    transitionStartTime,
    interactive,
    matchesFilter = true,
    gridHeight,
    itemSize,
    titleFontSize,
    priceFontSize,
    onOpenGallery,
}) {
    const ref = useRef();
    const imageRef = useRef();
    const titleRef = useRef();
    const skuRef = useRef();
    const badgePriceRef = useRef();
    const badgeWholesaleRef = useRef();
    const lockBodyMatRef = useRef();
    const lockShackleMatRef = useRef();

    const [hovered, setHovered] = useState(false);
    const texture = useTexture(toOptimizedWebp(data.image_url));

    const effectiveItemSize = itemSize || CONFIG.itemSize;
    const sizeScale = effectiveItemSize / 2.5;
    const titleScale = Number(titleFontSize ?? CONFIG.titleFontSize ?? 1.35) || 1.35;
    const priceScale = Number(priceFontSize ?? CONFIG.priceFontSize ?? 1.35) || 1.35;

    // Animation Refs
    const focusZ = useRef(0);
    const focusOffsetY = useRef(0);
    const rotationX = useRef(0);
    const rotationY = useRef(0);
    const curveZ = useRef(0);
    const transitionZ = useRef(0);
    const transitionY = useRef(0);
    const breathScale = useRef(1);

    const animatedPos = useRef({
        x: basePos.x,
        y: basePos.y,
    });
    const filterOpacity = useRef(1);
    const filterScale = useRef(1);
    const isSleep = useRef(false);
    const wasDimmedByFocus = useRef(false);

    useLayoutEffect(() => {
        const normalizedY =
            gridHeight > 0 ? basePos.y / (gridHeight / 2) : 0;
        if (gridVisible) {
            transitionZ.current = CONFIG.enterStartZ;
            transitionY.current = normalizedY * CONFIG.enterSpreadY;
            if (imageRef.current)
                imageRef.current.material.uOpacity = CONFIG.enterStartOpacity;
            isSleep.current = false;
        } else {
            transitionZ.current = 0;
            transitionY.current = 0;
            if (imageRef.current)
                imageRef.current.material.uOpacity = 1;
        }
    }, []);

    const imageDims = useMemo(() => {
        const maxSize = effectiveItemSize * 0.9;
        if (!texture.image)
            return { width: maxSize, height: maxSize };
        const imgAspect = texture.image.width / texture.image.height;
        return imgAspect > 1
            ? { width: maxSize, height: maxSize / imgAspect }
            : { width: maxSize * imgAspect, height: maxSize };
    }, [texture, effectiveItemSize]);

    // Derived typography dimensions so Price, Wholesale, Title, and SKU never overlap
    const labelGapFromImage = 0.1 * sizeScale;
    const priceFont = 0.135 * sizeScale * priceScale;
    const wholesaleFont = 0.11 * sizeScale * priceScale;
    const lockScale = sizeScale * (0.65 + 0.35 * priceScale);
    const titleFont = 0.115 * sizeScale * titleScale;
    const skuFont = 0.068 * sizeScale * Math.max(1, titleScale * 0.85);
    const titleMaxWidth = effectiveItemSize * 1.15;
    const titleOffsetY = -(priceFont * 1.38 + 0.06 * sizeScale);
    const estimatedTitleLines = data.title
        ? Math.min(3, Math.max(1, Math.ceil((String(data.title).length * titleFont * 0.56) / Math.max(0.5, titleMaxWidth))))
        : 0;
    const titleBlockHeight = estimatedTitleLines * titleFont * 1.25;
    const skuOffsetY = titleOffsetY - titleBlockHeight - 0.06 * sizeScale;
    const belowContentHeight =
        labelGapFromImage +
        Math.abs(skuOffsetY) +
        (data.sku ? skuFont * 1.45 : 0.04 * sizeScale);

    useFrame((state, delta) => {
        if (!ref.current || isSleep.current) return;

        // --- 0. Filter Animation ---
        easing.damp(animatedPos.current, "x", basePos.x, 0.2, delta);
        easing.damp(animatedPos.current, "y", basePos.y, 0.2, delta);

        const targetFilterOpacity = matchesFilter ? 1 : 0;
        const targetFilterScale = matchesFilter ? 1 : CONFIG.filterScaleTarget;
        easing.damp(filterOpacity, "current", targetFilterOpacity, CONFIG.filterOpacityDamp, delta);
        easing.damp(filterScale, "current", targetFilterScale, CONFIG.filterOpacityDamp, delta);

        const actualOpacity = imageRef.current?.material?.uOpacity ?? 1;
        if (actualOpacity < 0.01 && !matchesFilter) {
            ref.current.visible = false;
            return;
        }

        // --- 1. Stagger Logic ---
        const now = Date.now();
        const timeSinceTrigger = now - transitionStartTime;
        const staggerDelay = data.randomDelay || 0;
        const canTransition = timeSinceTrigger > staggerDelay;

        // --- 2. Calculate Targets ---
        let targetTransitionOpacity = 1.0;
        let targetTransitionZ = 0;
        const normalizedY = gridHeight > 0 ? basePos.y / (gridHeight / 2) : 0;
        let targetTransitionY = 0;

        if (gridVisible) {
            if (canTransition) {
                targetTransitionOpacity = 1.0;
                targetTransitionZ = 0;
                targetTransitionY = 0;
            } else {
                targetTransitionOpacity = CONFIG.enterStartOpacity;
                targetTransitionZ = CONFIG.enterStartZ;
                targetTransitionY = normalizedY * CONFIG.enterSpreadY;
            }
        } else {
            if (canTransition) {
                targetTransitionOpacity = 0.0;
                targetTransitionZ = CONFIG.exitEndZ;
                targetTransitionY = normalizedY * CONFIG.exitSpreadY;
            } else {
                targetTransitionOpacity = 1.0;
                targetTransitionZ = 0;
                targetTransitionY = 0;
            }
        }

        // --- 3. Base Position ---
        const x = animatedPos.current.x + rigState.current.x;
        const y = animatedPos.current.y + rigState.current.y;

        // --- 4. Dynamic Culling ---
        const currentCull = CONFIG.cullDistance * (rigState.zoom / 8);
        const isPositionVisible =
            Math.abs(x) < currentCull && Math.abs(y) < currentCull;

        if (!gridVisible && targetTransitionOpacity < 0.01 && filterOpacity.current < 0.01) {
            ref.current.visible = false;
            isSleep.current = true;
            return;
        }
        if (!isPositionVisible && !(!gridVisible && canTransition)) {
            ref.current.visible = false;
            return;
        }
        if (imageRef.current?.material.uOpacity < 0.01 && targetTransitionOpacity < 0.01) {
            ref.current.visible = false;
            return;
        }
        ref.current.visible = true;

        // --- 5. Curvature & Zoom ---
        const isZoomedIn = rigState.zoom <= CONFIG.zoomIn + 0.5;
        const maxZoom = CONFIG.zoomOut || 50;
        const zoomRatio = isZoomedIn
            ? 0
            : THREE.MathUtils.clamp((rigState.zoom - CONFIG.zoomIn) / (maxZoom - CONFIG.zoomIn), 0, 1);
        const smoothRatio = easing.cubic.inOut(zoomRatio);
        const distSq = x * x + y * y;
        const dist = Math.sqrt(distSq);
        const targetCurveZ = -distSq * CONFIG.curvatureStrength * smoothRatio;

        let rotX = 0;
        let rotY = 0;
        if (targetTransitionOpacity > 0.1) {
            const rotationIntensity = Math.min(dist * 0.4, 2.0) * smoothRatio;
            rotX = y * CONFIG.curvatureStrength * CONFIG.rotationStrength * rotationIntensity;
            rotY = -x * CONFIG.curvatureStrength * CONFIG.rotationStrength * rotationIntensity;
        }

        // --- 6. Interaction State ---
        const isFocusMode = rigState.activeId !== null;
        const isActive = rigState.activeId === index;
        const isHovered = hovered && interactive;

        let interactionScale = 1.0;
        let interactionOpacity = 1.0;
        let targetTextOpacity = 0;
        let targetFocusZ = 0;
        let targetFocusOffsetY = 0;

        if (isFocusMode) {
            if (isActive) {
                interactionOpacity = 1.0;
                targetTextOpacity = 1.0;
                targetFocusZ = 2;

                // Keep the ENTIRE block (image + price + wholesale + title + SKU) centered
                // inside the safe area between the top header and the bottom menu bar.
                const camDist = Math.max(2, state.camera.position.z - targetFocusZ);
                const vFov = (state.camera.fov * Math.PI) / 180;
                const visibleH = 2 * Math.tan(vFov / 2) * camDist;
                const visibleW = visibleH * state.camera.aspect;
                const viewportH = Math.max(420, state.size.height);
                const topMarginFrac = Math.min(0.16, Math.max(0.1, 82 / viewportH));
                const bottomMarginFrac = Math.min(0.26, Math.max(0.15, 118 / viewportH));
                const safeH = visibleH * (1 - topMarginFrac - bottomMarginFrac);
                const safeW = visibleW * 0.88;
                const safeCenterY = visibleH * ((bottomMarginFrac - topMarginFrac) / 2);

                const totalUnscaledH = imageDims.height + belowContentHeight;
                const maxUnscaledW = Math.max(imageDims.width, titleMaxWidth);
                const maxScaleH = safeH / Math.max(0.5, totalUnscaledH);
                const maxScaleW = safeW / Math.max(0.5, maxUnscaledW);

                interactionScale = Math.max(0.6, Math.min(CONFIG.focusScale, maxScaleH, maxScaleW));
                targetFocusOffsetY = safeCenterY + (belowContentHeight / 2) * interactionScale;
            } else {
                interactionScale = CONFIG.dimScale;
                interactionOpacity = CONFIG.dimOpacity;
                targetTextOpacity = 0;
                targetFocusZ = -0.5;
                wasDimmedByFocus.current = true;
            }
        } else {
            interactionScale = isHovered && !rigState.isDragging ? 1.05 : 1.0;
            targetFocusZ = isHovered && !rigState.isDragging ? 0.5 : 0;
        }

        const finalOpacity = interactionOpacity * targetTransitionOpacity * filterOpacity.current;
        const combinedScale = interactionScale * filterScale.current;

        // --- 7. Apply Animations ---
        easing.damp(ref.current.scale, "x", combinedScale, 0.15, delta);
        easing.damp(ref.current.scale, "y", combinedScale, 0.15, delta);
        easing.damp(focusZ, "current", targetFocusZ, 0.2, delta);
        easing.damp(focusOffsetY, "current", targetFocusOffsetY, 0.18, delta);
        easing.damp(curveZ, "current", targetCurveZ, 0.2, delta);
        easing.damp(transitionZ, "current", targetTransitionZ, CONFIG.transitionZDamp, delta);
        easing.damp(transitionY, "current", targetTransitionY, CONFIG.transitionYDamp, delta);

        ref.current.position.set(
            x,
            y + transitionY.current + focusOffsetY.current,
            curveZ.current + focusZ.current + transitionZ.current
        );
        easing.damp(rotationX, "current", rotX, 0.2, delta);
        easing.damp(rotationY, "current", rotY, 0.2, delta);
        ref.current.rotation.set(rotationX.current, rotationY.current, 0);

        let currentCardOpacity = finalOpacity;

        if (imageRef.current) {
            imageRef.current.material.uTime = state.clock.elapsedTime;
            const activeDamp = isActive ? 0.6 : 0.15;
            easing.damp(imageRef.current.material, "uActive", isActive ? 1 : 0, activeDamp, delta);

            let opacityDamp;
            const isFilterTransition = !matchesFilter || filterOpacity.current < 0.99;
            const isFocusRecovery = !isFocusMode && wasDimmedByFocus.current;

            if (isFilterTransition && gridVisible) {
                opacityDamp = CONFIG.filterOpacityDamp;
            } else if (isFocusRecovery && gridVisible) {
                opacityDamp = CONFIG.filterOpacityDamp;
                if (imageRef.current.material.uOpacity > 0.95) {
                    wasDimmedByFocus.current = false;
                }
            } else if (gridVisible) {
                opacityDamp = CONFIG.enterOpacityDamp;
            } else {
                opacityDamp = CONFIG.exitOpacityDamp;
            }

            easing.damp(imageRef.current.material, "uOpacity", finalOpacity, opacityDamp, delta);
            currentCardOpacity = imageRef.current.material.uOpacity;
        }

        // Update always-visible Price + Wholesale Locked badge AND focus-only Title + SKU
        if (gridVisible) {
            const badgeTarget = targetTransitionOpacity < 0.5 ? 0 : currentCardOpacity;

            if (badgePriceRef.current) {
                easing.damp(badgePriceRef.current, "fillOpacity", badgeTarget, 0.1, delta);
            }
            if (badgeWholesaleRef.current) {
                easing.damp(badgeWholesaleRef.current, "fillOpacity", badgeTarget, 0.1, delta);
            }
            if (lockBodyMatRef.current) {
                lockBodyMatRef.current.opacity = badgeTarget;
            }
            if (lockShackleMatRef.current) {
                lockShackleMatRef.current.opacity = badgeTarget;
            }

            const textTarget = targetTransitionOpacity < 0.8 ? 0 : targetTextOpacity;
            if (titleRef.current)
                easing.damp(titleRef.current, "fillOpacity", textTarget, 0.1, delta);
            if (skuRef.current)
                easing.damp(skuRef.current, "fillOpacity", textTarget * 0.75, 0.1, delta);

            const targetBreath = isActive
                ? 1 + Math.sin(state.clock.elapsedTime * 2.0) * 0.035
                : 1;
            easing.damp(breathScale, "current", targetBreath, 0.1, delta);

            if (titleRef.current) titleRef.current.scale.setScalar(breathScale.current);
            if (skuRef.current) skuRef.current.scale.setScalar(breathScale.current);
        }
    });

    const handleClick = (e) => {
        if (!interactive) return;
        if (rigState.isDragging) {
            e.stopPropagation();
            return;
        }
        e.stopPropagation();
        if (rigState.activeId === index) {
            if (onOpenGallery) {
                onOpenGallery(data, 0);
            } else {
                rigState.activeId = null;
            }
        } else {
            const isZoomedOut = rigState.zoom > CONFIG.zoomIn + 2;
            rigState.target.set(-basePos.x, -basePos.y, 0);
            if (isZoomedOut) {
                rigState.activeId = index;
                rigState.zoom = CONFIG.zoomIn;
            } else {
                rigState.activeId = index;
            }
        }
    };

    const labelY = -(imageDims.height / 2) - labelGapFromImage;
    const isActive = rigState.activeId === index;
    const hasPrice = Boolean(data.price);
    const priceGapX = 0.08 * sizeScale * Math.max(1, priceScale * 0.9);
    const lockOffsetX = hasPrice ? 0.06 * sizeScale * Math.max(1, priceScale * 0.85) : -0.26 * sizeScale;
    const lockCenterY = -priceFont * 0.52;

    return (
        <group ref={ref}>
            {/* Invisible Click Hitbox (covers image + price/wholesale row below) */}
            <mesh
                position={[0, -(priceFont * 0.75 + labelGapFromImage * 0.5), 0]}
                onPointerOver={() => setHovered(true)}
                onPointerOut={() => setHovered(false)}
                onClick={handleClick}
            >
                <planeGeometry
                    args={[
                        imageDims.width * 1.1,
                        imageDims.height * 1.1 + priceFont * 1.6 + labelGapFromImage,
                    ]}
                />
                <meshBasicMaterial visible={false} />
            </mesh>

            {/* Product Photo */}
            <mesh ref={imageRef}>
                <planeGeometry args={[imageDims.width, imageDims.height, 16, 16]} />
                <holoCardMaterial transparent={true} uTexture={texture} />
            </mesh>

            {/* ALWAYS VISIBLE UNDER IMAGE (Before Click): Price + Locked Wholesale */}
            {gridVisible && (
                <group position={[0, labelY, 0.015]}>
                    {hasPrice && (
                        <Text
                            ref={badgePriceRef}
                            position={[-priceGapX, 0, 0]}
                            fontSize={priceFont}
                            fontWeight={700}
                            color="#111111"
                            anchorY="top"
                            anchorX="right"
                            fillOpacity={1}
                        >
                            {data.price}
                        </Text>
                    )}

                    {/* 3D Padlock Icon */}
                    <group position={[lockOffsetX, lockCenterY, 0]}>
                        <mesh position={[0, -0.015 * lockScale, 0]}>
                            <planeGeometry args={[0.08 * lockScale, 0.065 * lockScale]} />
                            <meshBasicMaterial
                                ref={lockBodyMatRef}
                                color="#3b2314"
                                transparent
                                opacity={1}
                            />
                        </mesh>
                        <mesh position={[0, 0.02 * lockScale, 0]}>
                            <ringGeometry
                                args={[0.02 * lockScale, 0.034 * lockScale, 16, 1, 0, Math.PI]}
                            />
                            <meshBasicMaterial
                                ref={lockShackleMatRef}
                                color="#3b2314"
                                transparent
                                opacity={1}
                            />
                        </mesh>
                    </group>

                    <Text
                        ref={badgeWholesaleRef}
                        position={[lockOffsetX + 0.075 * lockScale, -priceFont * 0.08, 0]}
                        fontSize={wholesaleFont}
                        fontWeight={600}
                        color="#3b2314"
                        anchorY="top"
                        anchorX="left"
                        fillOpacity={1}
                    >
                        Wholesale
                    </Text>

                    {/* FOCUS-ONLY (After Click): Title + SKU */}
                    <Text
                        ref={titleRef}
                        position={[0, titleOffsetY, 0]}
                        fontSize={titleFont}
                        fontWeight={600}
                        lineHeight={1.22}
                        textAlign="center"
                        color="#111111"
                        anchorY="top"
                        anchorX="center"
                        maxWidth={titleMaxWidth}
                        fillOpacity={0}
                    >
                        {data.title}
                    </Text>
                    {data.sku && (
                        <Text
                            ref={skuRef}
                            position={[0, skuOffsetY, 0]}
                            fontSize={skuFont}
                            textAlign="center"
                            color="#666666"
                            anchorY="top"
                            anchorX="center"
                            fillOpacity={0}
                        >
                            {`SKU: ${data.sku}`}
                        </Text>
                    )}
                </group>
            )}

            <CloseButton
                isActive={isActive}
                position={[
                    imageDims.width / 2 - 0.15,
                    imageDims.height / 2 - 0.15,
                    0.02,
                ]}
                onClose={() => {
                    rigState.activeId = null;
                }}
            />
        </group>
    );
}