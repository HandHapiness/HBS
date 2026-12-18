import * as XLSX from "xlsx";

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
        ...(Object.keys(extraDetails).length > 0 ? { details: extraDetails } : {}),
      });
    } else {
      const existing = grouped.get(groupKey);
      if (!existing.sku && sku) existing.sku = sku;
      if (!existing.price && formattedPrice) existing.price = formattedPrice;
      if (!existing.image_url && primaryImage) existing.image_url = primaryImage;
      if (!existing.product_url && productUrl) existing.product_url = productUrl;
      if (!existing.description && descRes.value) existing.description = stripHtml(descRes.value);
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

  return {
    products: Array.from(grouped.values()),
    columns: rawHeaders.filter(Boolean),
    skipped: skipped,
    unnamedRows: unnamedCount,
    sheetName: preferredSheet,
    mappedFields: Object.keys(map),
  };
}
