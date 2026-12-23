// src/lib/productVariations.js
// Shared helpers for product sorting (newest first), variation parsing ($7 size step rule),
// color swatch mapping, size abbreviations (XS/S/M/L/XL/EU), and personalization detection.

export const COLOR_HEX_MAP = {
  black: "#1a1a1a",
  charcoal: "#36454f",
  noir: "#1a1a1a",
  noire: "#1a1a1a",
  white: "#f8f8f5",
  ivory: "#f5f0e1",
  cream: "#f3ead8",
  beige: "#d9c6a5",
  natural: "#d6bf96",
  straw: "#d8be8a",
  brown: "#6e472b",
  "dark brown": "#4a2e1a",
  cognac: "#9a4f25",
  tan: "#c29263",
  camel: "#c19a6b",
  ochre: "#cc8b2c",
  red: "#c82828",
  burgundy: "#6d1b2d",
  maroon: "#701f2b",
  pink: "#e58fb0",
  "pastel pink": "#f1b6cb",
  coral: "#e4725a",
  rose: "#d96c80",
  orange: "#dc762c",
  yellow: "#e5bd28",
  "bright yellow": "#f0c81f",
  mustard: "#c9971c",
  gold: "#cfa33a",
  golden: "#cfa33a",
  green: "#2f6f44",
  olive: "#666b38",
  sage: "#93a288",
  emerald: "#1b7a53",
  blue: "#2563a6",
  "sky blue": "#62a8dc",
  "pastel blue": "#8eb8d9",
  navy: "#1e3050",
  "dark blue": "#1c2d4a",
  turquoise: "#2da6a4",
  teal: "#1f7a7a",
  purple: "#73429a",
  lavender: "#a890c4",
  grey: "#808388",
  gray: "#808388",
  silver: "#b5b8bd",
  multicolor: "#d47c4a",
  "multi-color": "#d47c4a",
};

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];

const SIZE_LABEL_BY_ABBR = {
  XS: "Extra Small",
  S: "Small",
  M: "Medium",
  L: "Large",
  XL: "XL",
  XXL: "XXL",
  XXXL: "XXXL",
};

export const SIZE_STEP_PRICE = 7;

export function parseRetailPrice(price) {
  const raw = String(price ?? "").trim();
  const currency = raw.startsWith("£")
    ? "£"
    : raw.startsWith("€")
    ? "€"
    : "$";
  const numeric = parseFloat(
    raw.replace(/[^0-9.,-]/g, "").replace(",", ".")
  );
  return {
    currency,
    value: isNaN(numeric) ? 0 : Math.round(numeric * 100) / 100,
  };
}

export function formatCurrencyPrice(value, currency = "$") {
  const num = Math.max(0, Math.round((Number(value) || 0) * 100) / 100);
  const formatted = Number.isInteger(num)
    ? String(num)
    : num.toFixed(2).replace(/\.00$/, "");
  return `${currency}${formatted}`;
}

export function getSizeAbbr(label) {
  const s = String(label || "").trim().toLowerCase();
  if (!s) return "";
  if (s === "xs" || s.includes("extra small") || s === "x-small") return "XS";
  if (s === "s" || s === "small" || s === "sm") return "S";
  if (s === "m" || s === "medium" || s === "med") return "M";
  if (s === "l" || s === "large" || s === "lg" || s === "wide") return "L";
  if (s === "xxl" || s === "2xl" || s === "extra extra large") return "XXL";
  if (s === "xxxl" || s === "3xl") return "XXXL";
  if (s === "xl" || s.includes("extra large") || s === "x-large") return "XL";
  if (s === "mini") return "Mini";
  return String(label).trim();
}

export function normalizeColorHex(colorName, fallback = "#888888") {
  const key = String(colorName || "").trim().toLowerCase();
  if (!key) return fallback;
  if (/^#[0-9a-f]{3,6}$/i.test(key)) return key;
  if (COLOR_HEX_MAP[key]) return COLOR_HEX_MAP[key];
  for (const [name, hex] of Object.entries(COLOR_HEX_MAP)) {
    if (key.includes(name)) return hex;
  }
  return fallback;
}

/**
 * Given a list of size labels (e.g. ["Small","Medium","Large","XL"]) and a base price,
 * computes prices using the $7 step rule where Large = base price:
 *   Large = base, Medium = base - 7, Small = base - 14, XS = base - 21, XL = base + 7.
 */
export function buildSizesWithStepPrices(sizeEntries, basePriceRaw, step = SIZE_STEP_PRICE) {
  const { currency, value: baseVal } = parseRetailPrice(basePriceRaw);
  const cleaned = [];
  const seen = new Set();

  for (const entry of sizeEntries || []) {
    const rawLabel = typeof entry === "string" ? entry : entry?.label;
    const label = String(rawLabel || "").trim();
    if (!label) continue;
    const abbr = getSizeAbbr(label);
    const dedupeKey = abbr.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    cleaned.push({
      label: SIZE_LABEL_BY_ABBR[abbr] && label.toLowerCase() === "wide" ? "Large" : label,
      abbr,
      explicitPrice: typeof entry === "object" && entry?.price ? entry.price : null,
      sku: typeof entry === "object" && entry?.sku ? entry.sku : undefined,
    });
  }

  // Sort standard letter sizes XS -> S -> M -> L -> XL -> XXL
  const hasAllStandard = cleaned.every((s) => SIZE_ORDER.includes(s.abbr));
  if (hasAllStandard && cleaned.length > 1) {
    cleaned.sort((a, b) => SIZE_ORDER.indexOf(a.abbr) - SIZE_ORDER.indexOf(b.abbr));
  }

  const hasLarge = cleaned.some((s) => s.abbr === "L");
  const largeIdx = hasLarge ? SIZE_ORDER.indexOf("L") : -1;

  return cleaned.map((item, idx) => {
    let finalPrice = item.explicitPrice;
    if (!finalPrice && baseVal > 0) {
      let computed = baseVal;
      if (SIZE_ORDER.includes(item.abbr) && hasLarge) {
        const diff = SIZE_ORDER.indexOf(item.abbr) - largeIdx; // S:-2, M:-1, L:0, XL:+1
        computed = baseVal + diff * step;
      } else if (hasAllStandard) {
        const distFromLast = cleaned.length - 1 - idx;
        computed = baseVal - distFromLast * step;
      }
      computed = Math.max(1, Math.round(computed * 100) / 100);
      finalPrice = formatCurrencyPrice(computed, currency);
    }
    return {
      label: item.label,
      abbr: item.abbr,
      price: finalPrice || formatCurrencyPrice(baseVal, currency),
      ...(item.sku ? { sku: item.sku } : {}),
    };
  });
}

/**
 * Automatically inspect a product's title, description, and details to extract
 * multi-size variations (applying the $7 step rule), explicit color swatches,
 * and personalization flag.
 */
export function extractVariationsFromProduct(product) {
  const title = String(product?.title || "");
  const description = String(product?.description || "");
  const details = product?.details && typeof product.details === "object" ? product.details : {};
  const combined = `${title}\n${description}`;
  const lower = combined.toLowerCase();

  // 1. Detect multi-size specs
  let detectedSizes = [];
  const hasSmall = /\bsmall\s*[:(\-–]/i.test(description) || /\bavailable sizes\b[\s\S]{0,180}\bsmall\b/i.test(description);
  const hasMedium = /\bmedium\s*[:(\-–]/i.test(description) || /\bavailable sizes\b[\s\S]{0,180}\bmedium\b/i.test(description);
  const hasLarge = /\blarge\s*[:(\-–]/i.test(description) || /\bavailable sizes\b[\s\S]{0,180}\blarge\b/i.test(description);
  const hasWideAsLarge = /\bwide\s*[:(\-–]/i.test(description) && hasSmall && hasMedium;
  const hasXL = /\b(xl|x-large|extra large)\s*[:(\-–]/i.test(description) || /\bavailable sizes\b[\s\S]{0,220}\b(xl|extra large)\b/i.test(description);
  const hasXS = /\b(xs|x-small|extra small)\s*[:(\-–]/i.test(description) || /\bavailable sizes\b[\s\S]{0,220}\b(xs|extra small)\b/i.test(description);

  const letterSizes = [];
  if (hasXS) letterSizes.push("XS");
  if (hasSmall) letterSizes.push("Small");
  if (hasMedium) letterSizes.push("Medium");
  if (hasLarge || hasWideAsLarge) letterSizes.push("Large");
  if (hasXL) letterSizes.push("XL");

  if (letterSizes.length >= 2) {
    detectedSizes = buildSizesWithStepPrices(letterSizes, product.price);
  } else {
    // Check EU shoe size ranges (e.g. "EU 37–48")
    const euMatch = combined.match(/EU\s*(\d{2})\s*[-–to]+\s*(\d{2})/i);
    if (euMatch) {
      const start = parseInt(euMatch[1], 10);
      const end = parseInt(euMatch[2], 10);
      if (start >= 30 && end <= 52 && end > start) {
        const list = [];
        for (let s = start; s <= end; s++) {
          list.push({ label: `EU ${s}`, abbr: String(s), price: formatCurrencyPrice(parseRetailPrice(product.price).value, parseRetailPrice(product.price).currency) });
        }
        detectedSizes = list;
      }
    }
  }

  // 2. Detect explicit personalization / custom color note requests
  const hasPersonalization =
    /(personaliz|customiz|custom name|custom color|additional and custom colors|choose your color|preferred color|note us|color code|code color|monogram|embroidery request|send us a message to customize|just send me a message)/i.test(
      lower
    ) || String(details.Customizable || "").toLowerCase() === "yes";

  // 3. Detect colors only when explicitly declared in options or multi-color descriptions
  const detectedColors = [];
  const seenColor = new Set();
  const pushColor = (name, hex) => {
    const clean = String(name || "").trim();
    if (!clean || clean.length < 2 || /^\d+$/.test(clean)) return;
    const key = clean.toLowerCase();
    if (key === "other" || key === "default" || key === "n/a" || key === "none" || seenColor.has(key)) return;
    seenColor.add(key);
    detectedColors.push({
      name: clean.charAt(0).toUpperCase() + clean.slice(1),
      hex: hex && /^#[0-9a-f]{3,6}$/i.test(hex) ? hex : normalizeColorHex(clean),
    });
  };

  // Explicit Option 1 / Option 2 Color from Faire/Shopify details
  for (let i = 1; i <= 3; i++) {
    const optName = String(details[`Option ${i} Name`] || "").toLowerCase();
    const optVal = String(details[`Option ${i} Value`] || "").trim();
    if ((optName.includes("color") || optName.includes("colour")) && optVal) {
      optVal.split(/[,/|]+/).forEach((c) => pushColor(c));
    }
  }

  // Known color mentions for customizable / multi-color items
  if (hasPersonalization && detectedColors.length === 0) {
    if (title.toLowerCase().includes("tassel")) {
      ["Sky Blue", "Black", "White", "Red", "Gold", "Pink", "Green", "Burgundy"].forEach((c) =>
        pushColor(c)
      );
    } else if (title.toLowerCase().includes("babouche")) {
      ["Blue", "Yellow", "Black", "Brown", "Red", "White", "Green", "Gold"].forEach((c) =>
        pushColor(c)
      );
    } else if (title.toLowerCase().includes("hat") || title.toLowerCase().includes("tote") || title.toLowerCase().includes("round basket")) {
      ["Natural", "Black", "Pink", "Red", "Pastel Blue", "White"].forEach((c) => pushColor(c));
    }
  }

  const personalizationPrompt = hasPersonalization
    ? title.toLowerCase().includes("hat")
      ? "Add custom name & color code (e.g. Sofie - 29)"
      : "Add your preferred color or personalization note"
    : "";

  return {
    sizes: detectedSizes,
    colors: detectedColors,
    hasPersonalization,
    personalizationPrompt,
  };
}

/**
 * Format compact size line shown under the price on Home Page cards.
 * e.g. "Sizes: S · M · L" or "Sizes: EU 37–48"
 */
export function formatSizesLine(sizes) {
  if (!Array.isArray(sizes) || sizes.length === 0) return "";
  const abbrs = sizes.map((s) => (typeof s === "string" ? getSizeAbbr(s) : s.abbr || getSizeAbbr(s.label))).filter(Boolean);
  if (abbrs.length === 0) return "";

  // Compact EU shoe range display
  if (abbrs.length > 5 && abbrs.every((a) => /^\d{2}$/.test(a))) {
    return `Sizes: EU ${abbrs[0]}–${abbrs[abbrs.length - 1]}`;
  }

  // Format short list: "Sizes: S · M · L" or "Sizes: S · M · L · XL"
  return `Sizes: ${abbrs.join(" · ")}`;
}

/**
 * Extract a sortable timestamp from a product (prefers createdAt, falls back to numeric ts in id/image_url/sku).
 */
export function getProductSortTimestamp(product) {
  if (!product) return 0;
  if (product.createdAt) {
    const ms = Date.parse(product.createdAt);
    if (!isNaN(ms)) return ms;
  }
  const haystack = `${product.sku || ""} ${product.image_url || ""} ${product.id || ""}`;
  const tsMatch = haystack.match(/\b(1[6-9]\d{11})\b/);
  if (tsMatch) return parseInt(tsMatch[1], 10);
  const dateMatch = haystack.match(/(202\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/);
  if (dateMatch) {
    const ms = Date.parse(`${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}T12:00:00Z`);
    if (!isNaN(ms)) return ms;
  }
  return 0;
}

/**
 * Sort products newest-first (last added product appears first at the top).
 */
export function sortProductsNewestFirst(products) {
  if (!Array.isArray(products)) return [];
  return products
    .map((p, idx) => ({ p, idx, ts: getProductSortTimestamp(p) }))
    .sort((a, b) => {
      if (a.ts !== b.ts) return b.ts - a.ts;
      return a.idx - b.idx;
    })
    .map((entry) => entry.p);
}

/**
 * Read normalized variations object safely from any product.
 */
export function getProductVariations(product) {
  if (!product) {
    return { sizes: [], colors: [], hasPersonalization: false, personalizationPrompt: "" };
  }
  const v = product.variations && typeof product.variations === "object" ? product.variations : {};
  const sizes = Array.isArray(v.sizes) ? v.sizes.filter((s) => s && (s.label || s.abbr)) : [];
  const colors = Array.isArray(v.colors) ? v.colors.filter((c) => c && c.name) : [];
  const hasPersonalization = Boolean(v.hasPersonalization || product.hasPersonalization);
  const personalizationPrompt =
    v.personalizationPrompt ||
    product.personalizationPrompt ||
    (hasPersonalization ? "Add your preferred color or personalization note" : "");
  return { sizes, colors, hasPersonalization, personalizationPrompt };
}
