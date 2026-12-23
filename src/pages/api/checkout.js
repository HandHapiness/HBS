import Stripe from "stripe";
import fs from "fs";
import path from "path";

const CONTENT_FILE = path.resolve(process.cwd(), "backend/content.json");

function getStripeConfig() {
  try {
    if (fs.existsSync(CONTENT_FILE)) {
      const content = JSON.parse(fs.readFileSync(CONTENT_FILE, "utf8"));
      return content.stripe || { enabled: false, currency: "usd" };
    }
  } catch (e) {
    console.error("Error reading stripe configuration:", e);
  }
  return { enabled: false, currency: "usd" };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const stripeConfig = getStripeConfig();
  // If CMS Stripe integration is disabled globally, return 400
  if (stripeConfig.enabled === false) {
    return res.status(400).json({ error: "Checkout is currently disabled." });
  }

  const apiKey = process.env.STRIPE_SECRET_KEY;
  if (!apiKey) {
    console.error("Missing STRIPE_SECRET_KEY environment variable");
    return res.status(500).json({ error: "Payment gateway is not configured." });
  }

  try {
    const body = req.body || {};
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

    const protocol = req.headers["x-forwarded-proto"] || "http";
    const host = req.headers.host;
    const origin = `${protocol}://${host}`;

    const lineItems = [];
    const summaryParts = [];

    for (const entry of rawItems) {
      const title = String(entry?.title || "").trim();
      const price = entry?.price;
      const image = entry?.image || entry?.image_url || "";
      const qty = Math.min(999, Math.max(1, parseInt(entry?.qty, 10) || 1));
      const selectedSize = String(entry?.selectedSize || "").trim().slice(0, 60);
      const selectedColor = String(entry?.selectedColor || "").trim().slice(0, 60);
      const note = String(entry?.note || "").trim().slice(0, 300);

      if (!title || !price) continue;

      const numericPrice = parseFloat(String(price).replace(/[^0-9.,-]/g, "").replace(",", "."));
      if (isNaN(numericPrice) || numericPrice <= 0) continue;
      const amountInCents = Math.round(numericPrice * 100);

      const lineItemImages = [];
      if (image) {
        if (String(image).startsWith("http")) {
          lineItemImages.push(String(image));
        } else {
          lineItemImages.push(`${origin}${String(image).startsWith("/") ? "" : "/"}${image}`);
        }
      }

      const descParts = [];
      if (selectedSize) descParts.push(`Size: ${selectedSize}`);
      if (selectedColor) descParts.push(`Color: ${selectedColor}`);
      if (note) descParts.push(`Note: ${note}`);
      const description = descParts.join(" · ").slice(0, 480);

      summaryParts.push(
        `${qty}x ${[selectedSize, selectedColor].filter(Boolean).join("/") || title.slice(0, 20)}${note ? ` (${note.slice(0, 30)})` : ""}`
      );

      lineItems.push({
        price_data: {
          currency: stripeConfig.currency || "usd",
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

    const stripeInstance = new Stripe(apiKey, {
      apiVersion: "2023-10-16",
    });

    const first = rawItems[0] || {};
    const session = await stripeInstance.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: lineItems,
      metadata: {
        itemCount: String(lineItems.reduce((acc, li) => acc + (li.quantity || 1), 0)),
        itemsSummary: summaryParts.join(" | ").slice(0, 480),
        selectedSize: String(first.selectedSize || "").trim().slice(0, 60),
        selectedColor: String(first.selectedColor || "").trim().slice(0, 60),
        note: String(first.note || "").trim().slice(0, 400),
      },
      mode: "payment",
      success_url: `${origin}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/cancel`,
    });

    return res.status(200).json({ success: true, url: session.url });
  } catch (error) {
    console.error("Stripe Checkout Error:", error);
    return res.status(500).json({ error: error.message || "Failed to create checkout session." });
  }
}
