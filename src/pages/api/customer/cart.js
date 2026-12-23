// src/pages/api/customer/cart.js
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

function pickProductSnapshot(product, qty = 1) {
  return {
    key: resolveKey(product),
    title: product.title || "",
    sku: product.sku || "",
    price: product.price || "$0",
    image_url: product.image_url || "",
    product_url: product.product_url || "",
    brand: product.brand || "",
    qty: Math.max(1, parseInt(qty, 10) || 1),
  };
}

function sendCartResponse(res, customer) {
  const sanitized = sanitizeCustomer(customer);
  return res.status(200).json({
    success: true,
    cart: sanitized.cart || [],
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
  if (!Array.isArray(customer.cart)) customer.cart = [];

  if (req.method === "GET") {
    return sendCartResponse(res, customer);
  }

  if (req.method === "POST") {
    const { action = "add", product, qty = 1, key: rawKey } = req.body || {};
    const targetKey = resolveKey(rawKey || product);

    if (action === "clear") {
      customer.cart = [];
      await saveCustomers(customers);
      return sendCartResponse(res, customer);
    }

    if (action === "remove") {
      if (!targetKey) {
        return res.status(400).json({ error: "Item key is required." });
      }
      customer.cart = customer.cart.filter(
        (item) => resolveKey(item) !== targetKey
      );
      await saveCustomers(customers);
      return sendCartResponse(res, customer);
    }

    if (action === "update") {
      if (!targetKey) {
        return res.status(400).json({ error: "Item key is required." });
      }
      const targetQty = parseInt(qty, 10);
      if (isNaN(targetQty) || targetQty <= 0) {
        customer.cart = customer.cart.filter(
          (item) => resolveKey(item) !== targetKey
        );
      } else {
        customer.cart = customer.cart.map((item) =>
          resolveKey(item) === targetKey ? { ...item, qty: targetQty } : item
        );
      }
      await saveCustomers(customers);
      return sendCartResponse(res, customer);
    }

    // Default action: "add"
    if (!product || !product.title) {
      return res.status(400).json({ error: "Product is required." });
    }
    const key = resolveKey(product);
    if (!key) {
      return res.status(400).json({ error: "Product key is required." });
    }
    const addQty = Math.max(1, parseInt(qty, 10) || 1);
    const existing = customer.cart.find((item) => resolveKey(item) === key);
    if (existing) {
      existing.key = key;
      existing.qty = Math.max(1, (parseInt(existing.qty, 10) || 1) + addQty);
    } else {
      customer.cart.push(pickProductSnapshot(product, addQty));
    }
    await saveCustomers(customers);
    return sendCartResponse(res, customer);
  }

  if (req.method === "PUT") {
    const { key, product, qty } = req.body || {};
    const targetKey = resolveKey(key || product);
    const targetQty = parseInt(qty, 10);
    if (!targetKey) return res.status(400).json({ error: "Item key is required." });
    if (isNaN(targetQty) || targetQty <= 0) {
      customer.cart = customer.cart.filter(
        (item) => resolveKey(item) !== targetKey
      );
    } else {
      customer.cart = customer.cart.map((item) =>
        resolveKey(item) === targetKey ? { ...item, qty: targetQty } : item
      );
    }
    await saveCustomers(customers);
    return sendCartResponse(res, customer);
  }

  if (req.method === "DELETE") {
    const { key, clear } = req.query;
    if (clear === "1") {
      customer.cart = [];
    } else if (key) {
      const targetKey = resolveKey(key);
      customer.cart = customer.cart.filter(
        (item) => resolveKey(item) !== targetKey
      );
    }
    await saveCustomers(customers);
    return sendCartResponse(res, customer);
  }

  res.setHeader("Allow", ["GET", "POST", "PUT", "DELETE"]);
  return res.status(405).json({ error: "Method not allowed" });
}