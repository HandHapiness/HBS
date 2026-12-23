// src/pages/api/customer/cart.js
import {
  authenticateCustomer,
  getCustomers,
  saveCustomers,
  sanitizeCustomer,
} from "@/lib/customerAuth";
import { getProductKey } from "@/lib/wholesale";

function slugNote(note) {
  return String(note || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\u0600-\u06ff\-_]/g, "")
    .slice(0, 32);
}

function resolveKey(input) {
  if (!input) return "";
  if (typeof input === "string") return input.trim().toLowerCase();
  if (input.key && String(input.key).trim()) {
    return String(input.key).trim().toLowerCase();
  }
  const baseKey = getProductKey(input);
  if (!baseKey) return "";
  const size = String(input.selectedSize || "").trim().toLowerCase();
  const color = String(input.selectedColor || "").trim().toLowerCase();
  const noteKey = slugNote(input.note);
  if (!size && !color && !noteKey) return baseKey;
  if (!noteKey) return `${baseKey}__s:${size}__c:${color}`;
  return `${baseKey}__s:${size}__c:${color}__n:${noteKey}`;
}

function pickProductSnapshot(product, qty = 1) {
  const safeQty = Math.min(999, Math.max(1, parseInt(qty, 10) || 1));
  return {
    key: resolveKey({ ...product, key: undefined }),
    title: product.title || "",
    sku: product.sku || "",
    price: product.price || "$0",
    image_url: product.image_url || "",
    product_url: product.product_url || "",
    brand: product.brand || "",
    selectedSize: String(product.selectedSize || "").trim().slice(0, 60),
    selectedColor: String(product.selectedColor || "").trim().slice(0, 60),
    note: String(product.note || "").trim().slice(0, 300),
    qty: safeQty,
  };
}

function mergeCartItem(cart, rawProduct, rawQty = 1) {
  if (!rawProduct || !rawProduct.title) return false;
  const cleanProduct = { ...rawProduct };
  delete cleanProduct.key;
  const key = resolveKey(cleanProduct);
  if (!key) return false;
  const addQty = Math.min(999, Math.max(1, parseInt(rawQty ?? rawProduct.qty, 10) || 1));
  const existing = cart.find((item) => resolveKey(item) === key);
  if (existing) {
    existing.key = key;
    existing.qty = Math.min(999, Math.max(1, (parseInt(existing.qty, 10) || 1) + addQty));
    if (cleanProduct.note && String(cleanProduct.note).trim()) {
      existing.note = String(cleanProduct.note).trim().slice(0, 300);
    }
    if (cleanProduct.price) {
      existing.price = cleanProduct.price;
    }
  } else {
    cart.push(pickProductSnapshot(cleanProduct, addQty));
  }
  return true;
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
    const { action = "add", product, items, qty = 1, key: rawKey, note } = req.body || {};
    const targetKey = resolveKey(rawKey || product);

    if (action === "clear") {
      customer.cart = [];
      await saveCustomers(customers);
      return sendCartResponse(res, customer);
    }

    if (action === "add_many") {
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Items array is required." });
      }
      let addedCount = 0;
      for (const entry of items.slice(0, 50)) {
        const entryProduct = entry?.product || entry;
        const entryQty = entry?.qty ?? entryProduct?.qty ?? 1;
        if (mergeCartItem(customer.cart, entryProduct, entryQty)) {
          addedCount++;
        }
      }
      if (addedCount === 0) {
        return res.status(400).json({ error: "No valid products provided." });
      }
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

    if (action === "update_note") {
      if (!targetKey) {
        return res.status(400).json({ error: "Item key is required." });
      }
      const cleanNote = String(note ?? product?.note ?? "").trim().slice(0, 300);
      customer.cart = customer.cart.map((item) =>
        resolveKey(item) === targetKey ? { ...item, note: cleanNote } : item
      );
      await saveCustomers(customers);
      return sendCartResponse(res, customer);
    }

    if (action === "update") {
      if (!targetKey) {
        return res.status(400).json({ error: "Item key is required." });
      }
      const hasQty = req.body?.qty !== undefined;
      const targetQty = parseInt(qty, 10);
      if (hasQty && (isNaN(targetQty) || targetQty <= 0)) {
        customer.cart = customer.cart.filter(
          (item) => resolveKey(item) !== targetKey
        );
      } else {
        customer.cart = customer.cart.map((item) => {
          if (resolveKey(item) !== targetKey) return item;
          const next = { ...item };
          if (hasQty && !isNaN(targetQty) && targetQty > 0) next.qty = Math.min(999, targetQty);
          if (note !== undefined) next.note = String(note).trim().slice(0, 300);
          return next;
        });
      }
      await saveCustomers(customers);
      return sendCartResponse(res, customer);
    }

    // Default action: "add"
    if (!mergeCartItem(customer.cart, product, qty)) {
      return res.status(400).json({ error: "Product and key are required." });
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