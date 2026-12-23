// src/pages/api/customer/checkout.js
import Stripe from "stripe";
import fs from "fs";
import path from "path";
import { authenticateCustomer } from "@/lib/customerAuth";
import {
  getWholesaleOfferStatus,
  getWholesalePrice,
  parsePriceNumber,
  summarizeCart,
} from "@/lib/wholesale";

function getStripeCurrency() {
  try {
    const contentFile = path.resolve(process.cwd(), "backend/content.json");
    if (fs.existsSync(contentFile)) {
      const content = JSON.parse(fs.readFileSync(contentFile, "utf8"));
      return String(content?.stripe?.currency || "usd").toLowerCase();
    }
  } catch {}
  return "usd";
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const customer = await authenticateCustomer(req);
  if (!customer) {
    return res.status(401).json({ error: "Please sign in first." });
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    return res.status(500).json({ error: "Stripe is not configured on the server." });
  }

  try {
    const cart = Array.isArray(customer.cart) ? customer.cart : [];
    if (cart.length === 0) {
      return res.status(400).json({ error: "Your wholesale cart is empty." });
    }

    const offerStatus = getWholesaleOfferStatus(customer);
    const summary = summarizeCart(cart, offerStatus);

    if (!summary.meetsMinimum) {
      return res.status(400).json({
        error: `Minimum wholesale order is $${summary.minOrder}. Add $${Number(summary.remainingToMin || 0).toFixed(2)} more to continue.`,
      });
    }

    const { shippingAddress = "", notes = "" } = req.body || {};
    const host = req.headers.host;
    const proto = req.headers["x-forwarded-proto"] || "https";
    const origin =
      req.headers.origin || (host ? `${proto}://${host}` : "https://www.handmadebestseller.com");

    const currency = getStripeCurrency();

    const lineItems = cart
      .map((item) => {
        const retail = parsePriceNumber(item.price || item.retailPrice);
        const unitPrice = getWholesalePrice(retail);
        const unitAmount = Math.round(unitPrice * 100);
        const qty = Math.max(1, Number(item.qty) || 1);
        if (!unitAmount || unitAmount <= 0) return null;

        let imageList = [];
        if (item.image_url) {
          const fullUrl = item.image_url.startsWith("http")
            ? item.image_url
            : `${origin}${item.image_url.startsWith("/") ? "" : "/"}${item.image_url}`;
          if (fullUrl.startsWith("https://")) {
            imageList = [fullUrl];
          }
        }

        const descParts = [];
        if (item.sku) descParts.push(`SKU: ${item.sku}`);
        if (item.selectedSize) descParts.push(`Size: ${item.selectedSize}`);
        if (item.selectedColor) descParts.push(`Color: ${item.selectedColor}`);
        if (item.note) descParts.push(`Note: ${item.note}`);
        descParts.push("Wholesale 50% Off");

        return {
          price_data: {
            currency,
            product_data: {
              name: item.title || "Wholesale Product",
              description: descParts.join(" · ").slice(0, 480),
              ...(imageList.length > 0 ? { images: imageList } : {}),
            },
            unit_amount: unitAmount,
          },
          quantity: qty,
        };
      })
      .filter(Boolean);

    if (lineItems.length === 0) {
      return res.status(400).json({ error: "No valid priced items in cart." });
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: customer.email,
      line_items: lineItems,
      shipping_address_collection: shippingAddress
        ? undefined
        : {
            allowed_countries: [
              "US", "CA", "GB", "FR", "DE", "ES", "IT", "NL", "BE", "CH", "AU", "AE", "MA",
            ],
          },
      metadata: {
        type: "wholesale_order",
        customerId: String(customer.id),
        customerEmail: String(customer.email),
        shippingAddress: String(shippingAddress || "").trim().slice(0, 480),
        notes: String(notes || "").trim().slice(0, 480),
      },
      success_url: `${origin}/account?tab=orders&checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/account?tab=orders&checkout=canceled`,
    });

    return res.status(200).json({
      success: true,
      url: session.url,
      sessionId: session.id,
    });
  } catch (err) {
    console.error("Wholesale Stripe checkout error:", err);
    return res.status(500).json({ error: err.message || "Failed to start Stripe checkout." });
  }
}