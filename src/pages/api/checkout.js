// src/pages/api/checkout.js
// Optimized fast Stripe Checkout endpoint: cached SDK client, no blocking image/email fetches,
// saves customer info & pending order immediately, and fires SMTP + Telegram alerts asynchronously.
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getStripeContext } from "@/lib/stripeClient";
import { getOrders, saveOrders } from "@/lib/customerAuth";
import { notifyOrderReceived } from "@/lib/notifications";
import { getContentLive } from "@/pages/api/admin/content";
import { sanitizePreferences, sanitizeCurrency, convertUsdAmount, parsePriceNumber } from "@/lib/currency";

const CONTENT_FILE = path.resolve(process.cwd(), "backend/content.json");
let cmsStripeCache = { mtimeMs: 0, stripe: { enabled: false, currency: "usd" } };

function getCmsStripeFallback() {
  try {
    if (fs.existsSync(CONTENT_FILE)) {
      const stat = fs.statSync(CONTENT_FILE);
      if (cmsStripeCache.mtimeMs === stat.mtimeMs) return cmsStripeCache.stripe;
      const content = JSON.parse(fs.readFileSync(CONTENT_FILE, "utf8"));
      cmsStripeCache = {
        mtimeMs: stat.mtimeMs,
        stripe: content.stripe || { enabled: false, currency: "usd" },
      };
      return cmsStripeCache.stripe;
    }
  } catch {}
  return { enabled: false, currency: "usd" };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const [{ stripe, enabled: intEnabled, currency: intCurrency }, cmsStripe] = await Promise.all([
    getStripeContext(),
    Promise.resolve(getCmsStripeFallback()),
  ]);

  const isEnabled = intEnabled || Boolean(cmsStripe.enabled && stripe);
  if (!isEnabled) {
    return res.status(400).json({ error: "Stripe checkout is currently disabled." });
  }
  if (!stripe) {
    return res.status(500).json({ error: "Stripe secret key is not configured. Add it in Admin → Integrations & SEO." });
  }

  try {
    const body = req.body || {};
    const customerInfo = body.customer || null;

    let firstName = "";
    let lastName = "";
    let fullName = "";
    let email = "";
    let phone = "";
    let shippingAddress = "";
    let customerNote = "";

    if (customerInfo && typeof customerInfo === "object") {
      firstName = String(customerInfo.firstName || "").trim().slice(0, 80);
      lastName = String(customerInfo.lastName || "").trim().slice(0, 80);
      fullName = `${firstName} ${lastName}`.trim();
      email = String(customerInfo.email || "").trim().toLowerCase().slice(0, 160);
      phone = String(customerInfo.phone || "").trim().slice(0, 50);
      shippingAddress = String(customerInfo.shippingAddress || "").trim().slice(0, 480);
      customerNote = String(customerInfo.note || "").trim().slice(0, 400);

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
    }

    const rawItems = Array.isArray(body.items) && body.items.length > 0
      ? body.items
      : [{
          title: body.title,
          price: body.price,
          image: body.image,
          qty: body.qty ?? 1,
          selectedSize: body.selectedSize || "",
          selectedColor: body.selectedColor || "",
          note: body.note || "",
        }];

    if (rawItems.length > 50) {
      return res.status(400).json({ error: "Too many items in one checkout." });
    }

    const contentWrap = await getContentLive().catch(() => ({ content: null }));
    const preferences = sanitizePreferences(contentWrap?.content?.preferences);
    const requestedCurrency = body.currency
      ? sanitizeCurrency(body.currency, preferences.defaultCurrency)
      : sanitizeCurrency(intCurrency || cmsStripe.currency || preferences.defaultCurrency || "USD");

    const protocol = req.headers["x-forwarded-proto"] || "http";
    const host = req.headers.host;
    const origin = `${protocol}://${host}`;
    const currency = requestedCurrency.toLowerCase();

    const lineItems = [];
    const normalizedItems = [];
    const summaryParts = [];
    let totalAmount = 0;

    for (const entry of rawItems) {
      const title = String(entry?.title || "").trim().slice(0, 200);
      const price = entry?.price;
      const image = String(entry?.image || entry?.image_url || "").trim();
      const qty = Math.min(999, Math.max(1, parseInt(entry?.qty, 10) || 1));
      const selectedSize = String(entry?.selectedSize || "").trim().slice(0, 60);
      const selectedColor = String(entry?.selectedColor || "").trim().slice(0, 60);
      const note = String(entry?.note || "").trim().slice(0, 300);

      if (!title || !price) continue;

      const baseUsdPrice = parsePriceNumber(price);
      if (isNaN(baseUsdPrice) || baseUsdPrice <= 0) continue;
      const numericPrice = convertUsdAmount(baseUsdPrice, requestedCurrency, preferences.currencyRates);
      const amountInCents = Math.round(numericPrice * 100);
      const lineTotal = Math.round(numericPrice * qty * 100) / 100;
      totalAmount += lineTotal;

      // Speed optimization: only attach image if it's already a public HTTPS URL (prevents Stripe timeout)
      const lineItemImages = image.startsWith("https://") ? [image] : [];

      const descParts = [];
      if (selectedSize) descParts.push(`Size: ${selectedSize}`);
      if (selectedColor) descParts.push(`Color: ${selectedColor}`);
      if (note) descParts.push(`Note: ${note}`);
      const description = descParts.join(" · ").slice(0, 480);

      summaryParts.push(
        `${qty}x ${[selectedSize, selectedColor].filter(Boolean).join("/") || title.slice(0, 20)}`
      );

      normalizedItems.push({
        title,
        sku: String(entry?.sku || "").trim().slice(0, 80),
        image_url: image,
        selectedSize,
        selectedColor,
        note,
        unitPrice: numericPrice,
        qty,
        lineTotal,
      });

      lineItems.push({
        price_data: {
          currency,
          product_data: {
            name: title,
            ...(description ? { description } : {}),
            ...(lineItemImages.length > 0 ? { images: lineItemImages } : {}),
          },
          unit_amount: amountInCents,
        },
        quantity: qty,
      });
    }

    if (lineItems.length === 0) {
      return res.status(400).json({ error: "Title and valid price are required." });
    }

    const orderNumber = `HBS-${Date.now().toString().slice(-6)}`;
    const first = rawItems[0] || {};
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: lineItems,
      ...(email ? { customer_email: email } : {}),
      metadata: {
        orderNumber,
        customerName: fullName.slice(0, 120),
        customerPhone: phone.slice(0, 50),
        shippingAddress: shippingAddress.slice(0, 480),
        itemCount: String(lineItems.reduce((acc, li) => acc + (li.quantity || 1), 0)),
        itemsSummary: summaryParts.join(" | ").slice(0, 480),
        selectedSize: String(first.selectedSize || "").trim().slice(0, 60),
        selectedColor: String(first.selectedColor || "").trim().slice(0, 60),
        note: (customerNote || String(first.note || "")).trim().slice(0, 400),
      },
      mode: "payment",
      success_url: `${origin}/success?gateway=stripe&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/cancel`,
    });

    // Save pending order & fire non-blocking email/Telegram alerts AFTER Stripe returns URL!
    const now = new Date().toISOString();
    const pendingOrder = {
      id: `ord_${crypto.randomBytes(5).toString("hex")}`,
      orderNumber,
      customerId: String(customerInfo?.customerId || ""),
      customerName: fullName || "Guest Buyer",
      customerEmail: email,
      customerPhone: phone,
      shippingAddress,
      notes: customerNote,
      items: normalizedItems,
      totalQty: normalizedItems.reduce((acc, it) => acc + it.qty, 0),
      subtotal: Math.round(totalAmount * 100) / 100,
      total: Math.round(totalAmount * 100) / 100,
      currency: currency.toUpperCase(),
      paymentMethod: "stripe",
      paymentStatus: "pending",
      stripeSessionId: session.id,
      status: "Pending",
      trackingNumber: "",
      carrier: "",
      createdAt: now,
      updatedAt: now,
    };

    // Return checkout redirect URL IMMEDIATELY, persist order + notify in background
    res.status(200).json({ success: true, url: session.url, orderNumber });

    Promise.resolve().then(async () => {
      try {
        const orders = await getOrders();
        orders.push(pendingOrder);
        await saveOrders(orders);
      } catch (e) {
        console.error("Failed to save pending retail order:", e?.message);
      }
      await notifyOrderReceived(pendingOrder).catch((e) =>
        console.error("Order notification error:", e?.message)
      );
    });
  } catch (error) {
    console.error("Stripe Checkout Error:", error);
    return res.status(500).json({ error: error.message || "Failed to create checkout session." });
  }
}
