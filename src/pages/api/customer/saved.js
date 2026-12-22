// src/pages/api/customer/saved.js
import {
  authenticateCustomer,
  getCustomers,
  saveCustomers,
  sanitizeCustomer,
} from "@/lib/customerAuth";
import { getProductKey } from "@/lib/wholesale";

function pickProductSnapshot(product) {
  return {
    key: getProductKey(product),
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
    return res.status(200).json({
      success: true,
      savedProducts: customer.savedProducts,
      watchlist: customer.watchlist,
    });
  }

  if (req.method === "POST") {
    const { product, list = "saved", toggle = false } = req.body || {};
    if (!product || !product.title) {
      return res.status(400).json({ error: "Product is required." });
    }
    const field = getListField(list);
    const key = getProductKey(product);
    const exists = customer[field].some((item) => item.key === key);

    if (exists && toggle) {
      customer[field] = customer[field].filter((item) => item.key !== key);
    } else if (!exists) {
      customer[field].unshift(pickProductSnapshot(product));
    }

    await saveCustomers(customers);
    return res.status(200).json({
      success: true,
      saved: !exists || !toggle,
      customer: sanitizeCustomer(customer),
    });
  }

  if (req.method === "DELETE") {
    const { key, list = "saved" } = req.query;
    const field = getListField(list);
    if (!key) return res.status(400).json({ error: "Product key is required." });
    customer[field] = customer[field].filter((item) => item.key !== key);
    await saveCustomers(customers);
    return res.status(200).json({ success: true, customer: sanitizeCustomer(customer) });
  }

  res.setHeader("Allow", ["GET", "POST", "DELETE"]);
  return res.status(405).json({ error: "Method not allowed" });
}