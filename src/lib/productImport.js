import * as XLSX from "xlsx";
import {
  buildSizesWithStepPrices,
  extractVariationsFromProduct,
  getSizeAbbr,
  normalizeColorHex,
} from "./productVariations";

const COLUMN_ALIASES = {
  title: [
    "title",
    "name",
    "product title",
    "product name",
    "product_name",
    "product_title",
    "product name (english)",
    "item name",
    "heading",
  ],
  sku: [
    "sku",
    "item sku",
    "product sku",
    "variant sku",
    "variant_sku",
    "code",
    "item code",
    "ref",
    "reference",
  ],
  description: [
    "description",
    "desc",
    "body",
    "body (html)",
    "product description",
    "description (english)",
    "details",
    "short description",
  ],
  price: [
    "price",
    "retail price",
    "usd unit retail price",
    "usd unit wholesale price",
    "unit retail price",
    "unit wholesale price",
    "variant price",
    "sale price",
    "wholesale price",
    "eur unit retail price",
    "eur unit wholesale price",
    "gbr unit retail price",
    "gbr unit wholesale price",
    "gbp unit retail price",
    "gbp unit wholesale price",
    "cad unit retail price",
    "aud unit retail price",
    "amount",
  ],
  image_url: [
    "image_url",
    "main_image",
    "main image",
    "main image url",
    "image url",
    "image",
    "primary image",
    "primary_image",
    "image src",
    "option image",
    "photo",
    "thumbnail",
    "featured image",
  ],
  gallery: [
    "gallery",
    "gallery_images",
    "gallery images",
    "gallery image",
    "gallery urls",
    "images",
    "product images",
    "additional images",
    "extra images",
    "other images",
    "image gallery",
  ],
  brand: [
    "brand",
    "category",
    "collection",
    "product type",
    "product_type",
    "type",
    "vendor",
    "department",
  ],
  product_url: [
    "product_url",
    "product url",
    "url",
    "link",
    "external url",
    "wholesale url",
    "product token",
    "product_token",
  ],
  primary_color: ["primary_color", "primary color", "color", "colour"],
  primary_color_hex: ["primary_color_hex", "color hex", "colour hex", "hex"],
  size: ["size", "sizes", "available sizes", "variant size"],
  option1_name: ["option 1 name", "option1 name", "option_1_name"],
  option1_value: ["option 1 value", "option1 value", "option_1_value"],
  option2_name: ["option 2 name", "option2 name", "option_2_name"],
  option2_value: ["option 2 value", "option2 value", "option_2_value"],
  option3_name: ["option 3 name", "option3 name", "option_3_name"],
  option3_value: ["option 3 value", "option3 value", "option_3_value"],
};

function normHeader(value) {
  return String(value ?? "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function stripHtml(text) {
  return String(text ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

export function splitImageUrls(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.flatMap((entry) => splitImageUrls(entry));
  }
  const str = String(raw).trim();
  if (!str) return [];

  // Split by pipe, semicolon, newline, comma (only when not inside a path query), or whitespace before http/slash
  const tokens = str
    .split(/[\r\n|;]+|,\s*(?=(?:https?:\/\/|\/|[a-zA-Z0-9._-]+\/))|\s+(?=(?:https?:\/\/|\/))/)
    .map((t) => t.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);

  // Fallback comma split if we got a single item containing commas and multiple URLs
  const expanded = tokens.flatMap((t) => {
    if (t.includes(",") && (t.match(/https?:\/\//g) || []).length > 1) {
      return t.split(",").map((p) => p.trim()).filter(Boolean);
    }
    return [t];
  });

  // Deduplicate preserving order
  const seen = new Set();
  const result = [];
  for (const url of expanded) {
    if (
      (url.startsWith("http://") ||
        url.startsWith("https://") ||
        url.startsWith("/")) &&
      !seen.has(url)
    ) {
      seen.add(url);
      result.push(url);
    }
  }
  return result;
}

export function formatPrice(raw, currencySymbol = "$") {
  if (raw === undefined || raw === null) return "";
  const str = String(raw).trim();
  if (!str) return "";
  if (/^[$€£]/.test(str)) return str;
  const numeric = parseFloat(str.replace(/[^0-9.,-]/g, "").replace(",", "."));
  if (isNaN(numeric)) return str;
  const formatted = Number.isInteger(numeric)
    ? String(numeric)
    : numeric.toFixed(2).replace(/\.00$/, "");
  return `${currencySymbol}${formatted}`;
}

function currencySymbolForHeader(header) {
  const h = normHeader(header);
  if (h.includes("eur")) return "€";
  if (h.includes("gbr") || h.includes("gbp")) return "£";
  return "$";
}

function mapCategoryToBrand(rawCategory, title = "") {
  const val = `${rawCategory || ""} ${title || ""}`.toLowerCase();
  if (
    val.includes("moroccan footwear") ||
    val.includes("sandal") ||
    val.includes("slipper") ||
    val.includes("babouche") ||
    val.includes("shoe") ||
    val.includes("mule") ||
    val.includes("boot") ||
    val.includes("footwear")
  ) {
    return "Moroccan Footwear";
  }
  if (
    val.includes("moroccan home") ||
    val.includes("basket") ||
    val.includes("decor") ||
    val.includes("pouf") ||
    val.includes("storage") ||
    val.includes("planter") ||
    val.includes("home") ||
    val.includes("wall")
  ) {
    return "Moroccan Home";
  }
  if (
    val.includes("moroccan bags") ||
    val.includes("bag") ||
    val.includes("tote") ||
    val.includes("backpack") ||
    val.includes("clutch") ||
    val.includes("purse") ||
    val.includes("handbag") ||
    val.includes("crossbody")
  ) {
    return "Moroccan Bags";
  }
  return rawCategory ? String(rawCategory).trim() : "Moroccan Footwear";
}

function buildColumnMap(headers) {
  const normalizedHeaders = headers.map(normHeader);
  const map = {};
  const mappedIndices = new Set();

  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    const matches = [];
    for (const alias of aliases) {
      const idx = normalizedHeaders.indexOf(alias);
      if (idx !== -1 && !matches.includes(idx)) {
        matches.push(idx);
      }
    }
    if (matches.length > 0) {
      map[field] = matches;
      matches.forEach((idx) => mappedIndices.add(idx));
    }
  }

  return { map, mappedIndices, normalizedHeaders };
}

function firstNonEmpty(row, indices) {
  if (!indices) return { value: "", index: -1 };
  for (const idx of indices) {
    const val = row[idx];
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return { value: val, index: idx };
    }
  }
  return { value: "", index: -1 };
}

function isFaireInstructionRow(row) {
  if (!row || !row.length) return true;
  const nonEmpty = row.filter((c) => c !== undefined && c !== null && String(c).trim() !== "");
  if (nonEmpty.length === 0) return true;
  const first = String(row[0] ?? "").trim().toLowerCase();
  const joined = nonEmpty.slice(0, 6).map((c) => String(c).toLowerCase()).join(" ");
  return (
    first === "mandatory" ||
    first === "product_name_english" ||
    ((joined.includes("required") || joined.includes("mandatory")) && joined.includes("optional")) ||
    joined.includes("do not edit for exported products") ||
    (joined.includes("ex.") && joined.includes("ceramic mug")) ||
    joined.includes("english name of the product")
  );
}

/**
 * Parse a CSV or XLSX Buffer into normalized product objects while keeping
 * every extra column inside `product.details`.
 */
export function parseProductsBuffer(buffer, filename = "upload.csv") {
  const isCsv = /\.csv$/i.test(filename);
  const wb = XLSX.read(buffer, {
    type: "buffer",
    raw: false,
    ...(isCsv ? { codepage: 65001 } : {}),
  });

  const preferredSheet =
    wb.SheetNames.find((n) => n.toLowerCase() === "products") ||
    wb.SheetNames[0];
  const ws = wb.Sheets[preferredSheet];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });

  if (!rows || rows.length < 2) {
    return { products: [], columns: [], skipped: 0, sheetName: preferredSheet };
  }

  // Find header row (usually row 0; guard against blank leading rows)
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rows.length, 5); i++) {
    const nonEmptyCount = (rows[i] || []).filter((c) => String(c ?? "").trim() !== "").length;
    if (nonEmptyCount >= 2) {
      headerRowIdx = i;
      break;
    }
  }

  const rawHeaders = (rows[headerRowIdx] || []).map((h) => String(h ?? "").replace(/^\uFEFF/, "").trim());
  const { map, mappedIndices } = buildColumnMap(rawHeaders);

  const grouped = new Map();
  let skipped = 0;
  let unnamedCount = 0;

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || isFaireInstructionRow(row)) {
      skipped++;
      continue;
    }

    const titleRes = firstNonEmpty(row, map.title);
    const title = String(titleRes.value ?? "").trim();
    if (!title) {
      unnamedCount++;
      skipped++;
      continue;
    }

    const skuRes = firstNonEmpty(row, map.sku);
    const descRes = firstNonEmpty(row, map.description);
    const priceRes = firstNonEmpty(row, map.price);
    const mainImgRes = firstNonEmpty(row, map.image_url);
    const galleryRes = firstNonEmpty(row, map.gallery);
    const brandRes = firstNonEmpty(row, map.brand);
    const urlRes = firstNonEmpty(row, map.product_url);
    const colorRes = firstNonEmpty(row, map.primary_color);
    const hexRes = firstNonEmpty(row, map.primary_color_hex);

    const mainImageCandidates = splitImageUrls(mainImgRes.value);
    const galleryCandidates = splitImageUrls(galleryRes.value);
    const allImages = [];
    const seenImg = new Set();
    for (const u of [...mainImageCandidates, ...galleryCandidates]) {
      if (!seenImg.has(u)) {
        seenImg.add(u);
        allImages.push(u);
      }
    }

    const primaryImage = mainImageCandidates[0] || galleryCandidates[0] || "";
    const gallery = allImages.filter((u) => u !== primaryImage);

    let productUrl = String(urlRes.value ?? "").trim();
    if (productUrl && /^p_[a-z0-9]+$/i.test(productUrl)) {
      productUrl = `https://www.faire.com/product/${productUrl}`;
    }

    const priceHeader = priceRes.index >= 0 ? rawHeaders[priceRes.index] : "";
    const formattedPrice = formatPrice(
      priceRes.value,
      currencySymbolForHeader(priceHeader)
    );

    // Collect every non-empty extra column into details
    const extraDetails = {};
    for (let c = 0; c < rawHeaders.length; c++) {
      const colName = rawHeaders[c];
      if (!colName || mappedIndices.has(c)) continue;
      const cellVal = row[c];
      if (cellVal !== undefined && cellVal !== null && String(cellVal).trim() !== "") {
        extraDetails[colName] = String(cellVal).trim();
      }
    }

    const sku = String(skuRes.value ?? "").trim();
    const rawBrand = String(brandRes.value ?? "").trim();
    if (rawBrand) {
      extraDetails.original_category = rawBrand;
    }

    // Extract row-level size / color options (supports Faire, Shopify, custom CSV/XLSX)
    const sizeValRaw = String(firstNonEmpty(row, map.size).value || "").trim();
    const rowSizes = [];
    const rowColors = [];
    if (sizeValRaw) {
      sizeValRaw.split(/[,/|]+/).forEach((s) => {
        const clean = s.trim();
        if (clean) rowSizes.push({ label: clean, price: formattedPrice || null, sku });
      });
    }
    const rawColorCol = String(firstNonEmpty(row, map.primary_color).value || "").trim();
    const rawHexCol = String(firstNonEmpty(row, map.primary_color_hex).value || "").trim();
    if (rawColorCol && rawColorCol.toLowerCase() !== "other" && !/^\d+$/.test(rawColorCol)) {
      rawColorCol.split(/[,/|]+/).forEach((c) => {
        const clean = c.trim();
        if (clean && clean.length >= 2 && !/^\d+$/.test(clean)) {
          rowColors.push({
            name: clean.charAt(0).toUpperCase() + clean.slice(1),
            hex: normalizeColorHex(rawHexCol || clean),
          });
        }
      });
    }
    for (let o = 1; o <= 3; o++) {
      const oName = String(firstNonEmpty(row, map[`option${o}_name`]).value || "").trim().toLowerCase();
      const oVal = String(firstNonEmpty(row, map[`option${o}_value`]).value || "").trim();
      if (!oVal) continue;
      if (oName.includes("size")) {
        oVal.split(/[,/|]+/).forEach((s) => {
          const clean = s.trim();
          if (clean) rowSizes.push({ label: clean, price: formattedPrice || null, sku });
        });
      } else if (oName.includes("color") || oName.includes("colour")) {
        oVal.split(/[,/|]+/).forEach((c) => {
          const clean = c.trim();
          if (clean && clean.length >= 2 && !/^\d+$/.test(clean)) {
            rowColors.push({
              name: clean.charAt(0).toUpperCase() + clean.slice(1),
              hex: normalizeColorHex(clean),
            });
          }
        });
      }
    }

    // Group by product title so multi-variant rows (like Faire/Shopify exports) merge cleanly
    const groupKey = title.toLowerCase();
    if (!grouped.has(groupKey)) {
      grouped.set(groupKey, {
        title,
        sku,
        price: formattedPrice,
        image_url: primaryImage,
        product_url: productUrl,
        brand: mapCategoryToBrand(rawBrand, title),
        primary_color: String(colorRes.value ?? "").trim() || "other",
        primary_color_hex: String(hexRes.value ?? "").trim() || "#888888",
        description: stripHtml(descRes.value),
        gallery,
        _variantSizes: [...rowSizes],
        _variantColors: [...rowColors],
        ...(Object.keys(extraDetails).length > 0 ? { details: extraDetails } : {}),
      });
    } else {
      const existing = grouped.get(groupKey);
      if (!existing.sku && sku) existing.sku = sku;
      if (!existing.price && formattedPrice) existing.price = formattedPrice;
      if (!existing.image_url && primaryImage) existing.image_url = primaryImage;
      if (!existing.product_url && productUrl) existing.product_url = productUrl;
      if (!existing.description && descRes.value) existing.description = stripHtml(descRes.value);
      existing._variantSizes.push(...rowSizes);
      existing._variantColors.push(...rowColors);
      const existingSet = new Set([existing.image_url, ...(existing.gallery || [])].filter(Boolean));
      for (const u of allImages) {
        if (!existingSet.has(u)) {
          existingSet.add(u);
          existing.gallery.push(u);
        }
      }
      if (Object.keys(extraDetails).length > 0) {
        existing.details = { ...(existing.details || {}) };
        for (const [k, v] of Object.entries(extraDetails)) {
          if (!existing.details[k]) existing.details[k] = v;
        }
      }
    }
  }

  // Finalize variations for every grouped product (merge explicit row options + description analysis)
  const finalizedProducts = Array.from(grouped.values()).map((prod) => {
    const rawSizes = prod._variantSizes || [];
    const rawColors = prod._variantColors || [];
    delete prod._variantSizes;
    delete prod._variantColors;

    const auto = extractVariationsFromProduct(prod);

    // Deduplicate explicit sizes while preserving individual variant prices when present
    const seenSize = new Set();
    const mergedSizes = [];
    for (const s of rawSizes) {
      const abbr = getSizeAbbr(s.label);
      const key = abbr.toLowerCase();
      if (!key || seenSize.has(key)) continue;
      seenSize.add(key);
      mergedSizes.push({ label: s.label, abbr, price: s.price || null, ...(s.sku ? { sku: s.sku } : {}) });
    }
    const finalSizes =
      mergedSizes.length > 0
        ? buildSizesWithStepPrices(mergedSizes, prod.price)
        : auto.sizes;

    // Deduplicate colors
    const seenColor = new Set();
    const mergedColors = [];
    for (const c of [...rawColors, ...auto.colors]) {
      const key = String(c.name || "").trim().toLowerCase();
      if (!key || /^\d+$/.test(key) || seenColor.has(key)) continue;
      seenColor.add(key);
      mergedColors.push({ name: c.name, hex: c.hex || normalizeColorHex(c.name) });
    }

    if (finalSizes.length > 0 || mergedColors.length > 0 || auto.hasPersonalization) {
      prod.variations = {
        sizes: finalSizes,
        colors: mergedColors,
        hasPersonalization: auto.hasPersonalization,
        personalizationPrompt: auto.personalizationPrompt,
      };
    }

    return prod;
  });

  return {
    products: finalizedProducts,
    columns: rawHeaders.filter(Boolean),
    skipped: skipped,
    unnamedRows: unnamedCount,
    sheetName: preferredSheet,
    mappedFields: Object.keys(map),
  };
}
