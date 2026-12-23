export const WHOLESALE_DISCOUNT = 0.5; // 50% off normal retail price
export const WELCOME_MIN_ORDER = 100; // $100 during first 7 days after signup
export const STANDARD_MIN_ORDER = 100; // Default wholesale minimum (editable in Admin Dashboard)
export const WELCOME_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days (1 week)

export function normalizeWholesaleMinOrder(value, fallback = WELCOME_MIN_ORDER) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 1) return fallback;
  return Math.round(Math.min(100000, num) * 100) / 100;
}

export function parsePriceNumber(price) {
  if (typeof price === "number") return isNaN(price) ? 0 : price;
  const cleaned = String(price ?? "")
    .replace(/[^0-9.,-]/g, "")
    .replace(",", ".");
  const val = parseFloat(cleaned);
  return isNaN(val) ? 0 : val;
}

export function formatMoney(amount, symbol = "$") {
  const num = Number(amount) || 0;
  return `${symbol}${num.toFixed(2).replace(/\.00$/, "")}`;
}

export function getWholesalePrice(retailPrice) {
  const retail = parsePriceNumber(retailPrice);
  return Math.round(retail * WHOLESALE_DISCOUNT * 100) / 100;
}

export function getProductKey(product) {
  if (!product) return "";
  return String(product.sku || product.product_url || product.title || "")
    .trim()
    .toLowerCase();
}

export function getWholesaleOfferStatus(user, nowMs = Date.now(), config = null) {
  const promoMin = normalizeWholesaleMinOrder(config?.minOrder, WELCOME_MIN_ORDER);
  const stdMin = normalizeWholesaleMinOrder(config?.standardMinOrder, STANDARD_MIN_ORDER);

  if (!user || !user.offerExpiresAt) {
    return {
      isGuest: true,
      isPromoActive: true,
      minOrder: promoMin,
      standardMinOrder: stdMin,
      remainingMs: WELCOME_DURATION_MS,
      expiresAt: null,
    };
  }
  const expiresMs = Date.parse(user.offerExpiresAt);
  const remainingMs = isNaN(expiresMs) ? 0 : Math.max(0, expiresMs - nowMs);
  const isPromoActive = remainingMs > 0;
  return {
    isGuest: false,
    isPromoActive,
    minOrder: isPromoActive ? promoMin : stdMin,
    standardMinOrder: stdMin,
    remainingMs,
    expiresAt: user.offerExpiresAt,
  };
}

export function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return {
    days,
    hours,
    minutes,
    seconds,
    label: `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`,
  };
}

export function summarizeCart(cart = [], offerStatus) {
  const items = Array.isArray(cart) ? cart : [];
  let retailTotal = 0;
  let wholesaleTotal = 0;
  let totalQty = 0;

  for (const item of items) {
    const qty = Math.max(1, parseInt(item.qty, 10) || 1);
    const retailUnit = parsePriceNumber(item.price);
    const wholesaleUnit = getWholesalePrice(retailUnit);
    retailTotal += retailUnit * qty;
    wholesaleTotal += wholesaleUnit * qty;
    totalQty += qty;
  }

  retailTotal = Math.round(retailTotal * 100) / 100;
  wholesaleTotal = Math.round(wholesaleTotal * 100) / 100;
  const savings = Math.round((retailTotal - wholesaleTotal) * 100) / 100;
  const minOrder = offerStatus?.minOrder ?? WELCOME_MIN_ORDER;
  const remainingToMin = Math.max(0, Math.round((minOrder - wholesaleTotal) * 100) / 100);
  const meetsMinimum = wholesaleTotal >= minOrder && totalQty > 0;
  const progressPct = Math.min(100, minOrder > 0 ? Math.round((wholesaleTotal / minOrder) * 100) : 0);

  return {
    totalQty,
    retailTotal,
    wholesaleTotal,
    savings,
    minOrder,
    remainingToMin,
    meetsMinimum,
    progressPct,
  };
}
