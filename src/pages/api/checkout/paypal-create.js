// src/pages/api/checkout/paypal-create.js
import crypto from "crypto";
import { createPayPalOrder, getPayPalConfig } from "@/lib/paypalClient";
import { getOrders, saveOrders } from "@/lib/customerAuth";
import { notifyOrderReceived } from "@/lib/notifications";
import { getContentLive } from "@/pages/api/admin/content";
import { sanitizePreferences, sanitizeCurrency, convertUsdAmount, parsePriceNumber } from "@/lib/currency";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const pp = await getPayPalConfig();
  if (!pp.ready) {
    return res.status(400).json({ error: "PayPal is not enabled or configured yet." });
  }

  try {
    const body = req.body || {};
    const customerInfo = body.customer || {};
    const firstName = String(customerInfo.firstName || "").trim().slice(0, 80);
    const lastName = String(customerInfo.lastName || "").trim().slice(0, 80);
    const fullName = `${firstName} ${lastName}`.trim();
    const email = String(customerInfo.email || "").trim().toLowerCase().slice(0, 160);
    const phone = String(customerInfo.phone || "").trim().slice(0, 50);
    const shippingAddress = String(customerInfo.shippingAddress || "").trim().slice(0, 480);

    if (!firstName || !lastName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone || !shippingAddress) {
      return res.status(400).json({
        error: "Please fill in your first name, last name, valid email, phone number, and shipping address.",
      });
    }
    if (body.acceptedPolicies !== true) {
      return res.status(400).json({
        error: "Please confirm that you have read and accept the Shipping Policy and Return Policy before continuing.",
      });
    }

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 50) {
      return res.status(400).json({ error: "Please provide between 1 and 50 valid items." });
    }

    const contentWrap = await getContentLive().catch(() => ({ content: null }));
    const preferences = sanitizePreferences(contentWrap?.content?.preferences);
    const requestedCurrency = body.currency
      ? sanitizeCurrency(body.currency, preferences.defaultCurrency)
      : sanitizeCurrency(pp.currency || preferences.defaultCurrency || "USD");

    // PayPal Orders API supports USD, EUR, GBP directly; AED falls back cleanly to USD
    const paypalCurrency = requestedCurrency === "AED" ? "USD" : requestedCurrency;

    const normalizedItems = [];
    let total = 0;

    for (const entry of rawItems) {
      const title = String(entry?.title || "").trim().slice(0, 200);
      const qty = Math.min(999, Math.max(1, parseInt(entry?.qty, 10) || 1));
      const baseUsdPrice = parsePriceNumber(entry?.price);
      if (!title || isNaN(baseUsdPrice) || baseUsdPrice <= 0) continue;
      const numericPrice = convertUsdAmount(baseUsdPrice, paypalCurrency, preferences.currencyRates);
      const lineTotal = Math.round(numericPrice * qty * 100) / 100;
      total += lineTotal;
      normalizedItems.push({
        title,
        sku: String(entry?.sku || "").trim().slice(0, 80),
        image_url: String(entry?.image || entry?.image_url || "").trim().slice(0, 500),
        selectedSize: String(entry?.selectedSize || "").trim().slice(0, 60),
        selectedColor: String(entry?.selectedColor || "").trim().slice(0, 60),
        note: String(entry?.note || "").trim().slice(0, 300),
        unitPrice: numericPrice,
        qty,
        lineTotal,
      });
    }

    total = Math.round(total * 100) / 100;
    if (normalizedItems.length === 0 || total <= 0) {
      return res.status(400).json({ error: "No valid priced items found." });
    }

    const protocol = req.headers["x-forwarded-proto"] || "http";
    const host = req.headers.host;
    const origin = `${protocol}://${host}`;
    const orderNumber = `HBS-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();

    const ppOrder = await createPayPalOrder({
      amount: total,
      currency: paypalCurrency,
      referenceId: orderNumber,
      description: `${normalizedItems[0].title}${normalizedItems.length > 1 ? ` +${normalizedItems.length - 1} more` : ""}`,
      returnUrl: `${origin}/success?gateway=paypal&order_number=${encodeURIComponent(orderNumber)}`,
      cancelUrl: `${origin}/cancel`,
    });

    const newOrder = {
      id: `ord_${crypto.randomBytes(5).toString("hex")}`,
      orderNumber,
      customerId: String(customerInfo.customerId || ""),
      customerName: fullName,
      customerEmail: email,
      customerPhone: phone,
      shippingAddress,
      notes: String(customerInfo.note || "").trim().slice(0, 400),
      items: normalizedItems,
      totalQty: normalizedItems.reduce((acc, it) => acc + it.qty, 0),
      subtotal: total,
      total,
      currency: paypalCurrency,
      paymentMethod: "paypal",
      paymentStatus: "pending",
      paypalOrderId: ppOrder.id,
      status: "Pending",
      trackingNumber: "",
      carrier: "",
      createdAt: now,
      updatedAt: now,
    };

    const orders = await getOrders();
    orders.push(newOrder);
    await saveOrders(orders);

    // Fire-and-forget notifications so PayPal redirect stays instant
    notifyOrderReceived(newOrder).catch((e) => console.error("Order notify err:", e?.message));

    return res.status(200).json({
      success: true,
      url: ppOrder.approveUrl,
      paypalOrderId: ppOrder.id,
      orderNumber,
    });
  } catch (err) {
    console.error("PayPal create error:", err);
    return res.status(500).json({ error: err.message || "Failed to start PayPal checkout." });
  }
}
