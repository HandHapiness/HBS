// src/pages/api/customer/saved.js
import {
  authenticateCustomer,
  getCustomers,
  saveCustomers,
  sanitizeCustomer,
} from "@/lib/customerAuth";
import { getProductKey } from "@/lib/wholesale";

function resolveKey(input) {
  if (!input) return "";
  if (typeof input === "string") return input.trim().toLowerCase();
  if (input.key && String(input.key).trim()) {
    return String(input.key).trim().toLowerCase();
  }
  return getProductKey(input);
}

function pickProductSnapshot(product) {
  return {
    key: resolveKey(product),
    title: product.title || "",
    sku: product.sku || "",
    price: product.price || "$0",
    image_url: product.image_url || "",
    product_url: product.product_url || "",
    brand: product.brand || "",
    description: product.description || "",
    gallery: Array.isArray(product.gallery) ? product.gallery : [],
    addedAt: new Date().toISOString(),
  };
}

function sendSavedResponse(res, customer, saved) {
  const sanitized = sanitizeCustomer(customer);
  return res.status(200).json({
    success: true,
    ...(typeof saved === "boolean" ? { saved } : {}),
    savedProducts: sanitized.savedProducts || [],
    watchlist: sanitized.watchlist || [],
    customer: sanitized,
  });
}

export default async function handler(req, res) {
  const authed = await authenticateCustomer(req);
  if (!authed) return res.status(401).json({ error: "Unauthorized" });

  res.setHeader("Cache-Control", "no-store, max-age=0");

  const customers = await getCustomers();
  const idx = customers.findIndex((c) => c.id === authed.id);
  if (idx === -1) return res.status(404).json({ error: "Account not found" });

  const customer = customers[idx];
  if (!Array.isArray(customer.savedProducts)) customer.savedProducts = [];
  if (!Array.isArray(customer.watchlist)) customer.watchlist = [];

  const getListField = (listType) =>
    listType === "watchlist" ? "watchlist" : "savedProducts";

  if (req.method === "GET") {
    return sendSavedResponse(res, customer);
  }

  if (req.method === "POST") {
    const { product, list = "saved", toggle = true } = req.body || {};
    if (!product || (!product.title && !product.key && !product.sku)) {
      return res.status(400).json({ error: "Product is required." });
    }
    const field = getListField(list);
    const key = resolveKey(product);
    if (!key) {
      return res.status(400).json({ error: "Product key is required." });
    }
    const exists = customer[field].some((item) => resolveKey(item) === key);

    if (exists && toggle) {
      customer[field] = customer[field].filter((item) => resolveKey(item) !== key);
    } else if (!exists) {
      customer[field].unshift(pickProductSnapshot(product));
    }

    await saveCustomers(customers);
    return sendSavedResponse(res, customer, !exists || !toggle);
  }

  if (req.method === "DELETE") {
    const { key, list = "saved" } = req.query;
    const field = getListField(list);
    if (!key) return res.status(400).json({ error: "Product key is required." });
    const targetKey = resolveKey(key);
    customer[field] = customer[field].filter((item) => resolveKey(item) !== targetKey);
    await saveCustomers(customers);
    return sendSavedResponse(res, customer);
  }

  res.setHeader("Allow", ["GET", "POST", "DELETE"]);
  return res.status(405).json({ error: "Method not allowed" });
}