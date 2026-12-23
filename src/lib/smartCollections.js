// src/lib/smartCollections.js
// Shared client-safe helpers for Best sellers, Newly listed, and Recommended storefront sections.

export const SMART_COLLECTION_NAMES = [
  "Footwear",
  "Bags & Backpacks",
  "Baskets & Decor",
  "All Products",
  "Best sellers",
  "Newly listed",
  "Recommended",
];

export const SECTION_IDX = {
  FOOTWEAR: 0,
  BAGS: 1,
  DECOR: 2,
  ALL: 3,
  BEST_SELLERS: 4,
  NEWLY_LISTED: 5,
  RECOMMENDED: 6,
};

const STORAGE_KEY = "hbs_interest_keywords_v1";
const MAX_KEYWORDS = 24;

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "your", "our", "are", "was",
  "you", "all", "new", "hot", "top", "best", "buy", "shop", "sale", "free", "size",
  "sizes", "color", "colors", "made", "handmade", "handcrafted", "moroccan", "morocco",
  "gift", "gifts", "set", "pcs", "piece", "pieces", "pack", "sku", "www", "http",
  "https", "com", "org", "net", "not", "can", "will", "more", "about", "into",
  "over", "under", "very", "just", "like", "have", "has", "been", "being", "their",
  "they", "them", "what", "which", "who", "how", "why", "when", "where", "women",
  "womens", "woman", "mens", "men", "mom", "trim", "style", "look", "bag", "bags",
]);

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^a-z0-9\u0600-\u06ff\s-]+/g, " ")
    .split(/[\s-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));
}

function dedupeKeywords(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const clean = String(item || "").trim().toLowerCase();
    if (!clean || clean.length < 3 || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= MAX_KEYWORDS) break;
  }
  return out;
}

function extractUrlSearchTerms() {
  if (typeof window === "undefined") return [];
  const collected = [];
  const paramKeys = ["q", "search", "s", "query", "keyword", "keywords", "utm_term", "p", "wd", "text"];

  try {
    const params = new URLSearchParams(window.location.search || "");
    for (const key of paramKeys) {
      const val = params.get(key);
      if (val) collected.push(...tokenize(val));
    }
  } catch {}

  try {
    if (document.referrer) {
      const refUrl = new URL(document.referrer);
      for (const key of paramKeys) {
        const val = refUrl.searchParams.get(key);
        if (val) collected.push(...tokenize(val));
      }
    }
  } catch {}

  return dedupeKeywords(collected);
}

export function readBrowserInterestKeywords() {
  if (typeof window === "undefined") return [];
  let saved = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) saved = parsed;
  } catch {}

  const urlTerms = extractUrlSearchTerms();
  const merged = dedupeKeywords([...urlTerms, ...saved]);

  if (urlTerms.length > 0) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch {}
  }

  return merged;
}

export function addBrowserInterestKeywords(rawText) {
  const tokens = tokenize(rawText);
  if (tokens.length === 0) return readBrowserInterestKeywords();
  const current = readBrowserInterestKeywords();
  const merged = dedupeKeywords([...tokens, ...current]);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch {}
  }
  return merged;
}

export function clearBrowserInterestKeywords() {
  if (typeof window === "undefined") return [];
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
  return [];
}

export function extractAccountKeywords(customer, orders = []) {
  const words = [];
  const pushFromItem = (item) => {
    if (!item) return;
    if (item.title) words.push(...tokenize(item.title));
    if (item.brand) words.push(...tokenize(item.brand));
    if (item.selectedColor) words.push(...tokenize(item.selectedColor));
  };

  if (customer) {
    if (Array.isArray(customer.savedProducts)) customer.savedProducts.forEach(pushFromItem);
    if (Array.isArray(customer.watchlist)) customer.watchlist.forEach(pushFromItem);
    if (Array.isArray(customer.cart)) customer.cart.forEach(pushFromItem);
  }

  if (Array.isArray(orders)) {
    for (const order of orders) {
      if (Array.isArray(order?.items)) order.items.forEach(pushFromItem);
    }
  }

  return dedupeKeywords(words);
}

function parseTimestamp(product) {
  const ts = Date.parse(product?.createdAt || product?.updatedAt || "");
  return Number.isFinite(ts) ? ts : 0;
}

export function getBestSellers(products = [], reviewCounts = {}, limit = 24) {
  const list = Array.isArray(products) ? products.slice() : [];
  return list
    .map((p, idx) => {
      const pid = String(p?.id || p?.sku || "").trim().toLowerCase();
      const titleKey = String(p?.title || "").trim().toLowerCase();
      const revScore = (reviewCounts[pid] || 0) * 10 + (reviewCounts[titleKey] || 0) * 10;
      const featuredScore = p?.featured || p?.bestseller || p?.bestSeller ? 25 : 0;
      const galleryScore = Array.isArray(p?.gallery) ? Math.min(8, p.gallery.length) : 0;
      const text = `${p?.title || ""} ${p?.brand || ""}`.toLowerCase();
      const keywordBoost =
        (text.includes("straw") || text.includes("tote") ? 4 : 0) +
        (text.includes("leather") || text.includes("babouche") ? 4 : 0) +
        (text.includes("sandal") || text.includes("basket") ? 3 : 0);
      const score = revScore + featuredScore + galleryScore + keywordBoost - idx * 0.01;
      return { p, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.p);
}

export function getNewlyListed(products = [], limit = 24) {
  const list = Array.isArray(products) ? products.slice() : [];
  return list
    .sort((a, b) => parseTimestamp(b) - parseTimestamp(a))
    .slice(0, limit);
}

export function getRecommendedProducts(products = [], keywords = [], fallbackList = [], limit = 24) {
  const list = Array.isArray(products) ? products : [];
  const cleanKw = dedupeKeywords(keywords);

  if (cleanKw.length === 0) {
    return {
      items: (Array.isArray(fallbackList) && fallbackList.length > 0 ? fallbackList : list).slice(0, limit),
      matchedKeywords: [],
      hasMatches: false,
    };
  }

  const matchedKwSet = new Set();
  const scored = list.map((p, idx) => {
    const title = String(p?.title || "").toLowerCase();
    const brand = String(p?.brand || "").toLowerCase();
    const desc = String(p?.description || "").toLowerCase();
    const sku = String(p?.sku || "").toLowerCase();
    const detailsText = p?.details && typeof p.details === "object"
      ? Object.values(p.details).join(" ").toLowerCase()
      : "";

    let score = 0;
    for (const kw of cleanKw) {
      let hit = false;
      if (title.includes(kw)) {
        score += 8;
        hit = true;
      }
      if (brand.includes(kw)) {
        score += 4;
        hit = true;
      }
      if (sku.includes(kw)) {
        score += 6;
        hit = true;
      }
      if (desc.includes(kw) || detailsText.includes(kw)) {
        score += 3;
        hit = true;
      }
      if (hit) matchedKwSet.add(kw);
    }

    return { p, score, idx };
  });

  const matching = scored.filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score || a.idx - b.idx);

  if (matching.length === 0) {
    return {
      items: (Array.isArray(fallbackList) && fallbackList.length > 0 ? fallbackList : list).slice(0, limit),
      matchedKeywords: cleanKw.slice(0, 6),
      hasMatches: false,
    };
  }

  const pickedKeys = new Set(matching.map((entry) => entry.p?.sku || entry.p?.id || entry.p?.title));
  const items = matching.map((entry) => entry.p);

  // Top up gently with fallback items only if fewer than 6 matched so the 3D grid stays balanced
  if (items.length < 6 && Array.isArray(fallbackList)) {
    for (const fb of fallbackList) {
      const k = fb?.sku || fb?.id || fb?.title;
      if (pickedKeys.has(k)) continue;
      pickedKeys.add(k);
      items.push(fb);
      if (items.length >= Math.min(limit, 12)) break;
    }
  }

  return {
    items: items.slice(0, limit),
    matchedKeywords: Array.from(matchedKwSet).slice(0, 6),
    hasMatches: true,
  };
}
