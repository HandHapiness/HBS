// src/pages/api/customer/cart.js
import {
  authenticateCustomer,
  getCustomers,
  saveCustomers,
  sanitizeCustomer,
} from "@/lib/customerAuth";
import { getProductKey } from "@/lib/wholesale";

function pickProductSnapshot(product, qty = 1) {
  return {
    key: getProductKey(product),
    title: product.title || "",
    sku: product.sku || "",
    price: product.price || "$0",
    image_url: product.image_url || "",
    product_url: product.product_url || "",
    brand: product.brand || "",
    qty: Math.max(1, parseInt(qty, 10) || 1),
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
  if (!Array.isArray(customer.cart)) customer.cart = [];

  if (req.method === "GET") {
    return res.status(200).json({ success: true, cart: customer.cart });
  }

  if (req.method === "POST") {
    const { product, qty = 1 } = req.body || {};
    if (!product || !product.title) {
      return res.status(400).json({ error: "Product is required." });
    }
    const key = getProductKey(product);
    const existing = customer.cart.find((item) => item.key === key);
    if (existing) {
      existing.qty = Math.max(1, (existing.qty || 1) + (parseInt(qty, 10) || 1));
    } else {
      customer.cart.push(pickProductSnapshot(product, qty));
    }
    await saveCustomers(customers);
    return res.status(200).json({ success: true, customer: sanitizeCustomer(customer) });
  }

  if (req.method === "PUT") {
    const { key, qty } = req.body || {};
    const targetQty = parseInt(qty, 10);
    if (!key) return res.status(400).json({ error: "Item key is required." });
    if (isNaN(targetQty) || targetQty <= 0) {
      customer.cart = customer.cart.filter((item) => item.key !== key);
    } else {
      customer.cart = customer.cart.map((item) =>
        item.key === key ? { ...item, qty: targetQty } : item
      );
    }
    await saveCustomers(customers);
    return res.status(200).json({ success: true, customer: sanitizeCustomer(customer) });
  }

  if (req.method === "DELETE") {
    const { key, clear } = req.query;
    if (clear === "1") {
      customer.cart = [];
    } else if (key) {
      customer.cart = customer.cart.filter((item) => item.key !== key);
    }
    await saveCustomers(customers);
    return res.status(200).json({ success: true, customer: sanitizeCustomer(customer) });
  }

  res.setHeader("Allow", ["GET", "POST", "PUT", "DELETE"]);
  return res.status(405).json({ error: "Method not allowed" });
}