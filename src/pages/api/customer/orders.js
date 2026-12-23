// src/pages/api/customer/orders.js
import crypto from "crypto";
import { getStripeContext } from "@/lib/stripeClient";
import { notifyPaymentConfirmed } from "@/lib/notifications";
import {
  authenticateCustomer,
  getCustomers,
  saveCustomers,
  getOrders,
  saveOrders,
} from "@/lib/customerAuth";
import {
  getWholesaleOfferStatus,
  getWholesalePrice,
  parsePriceNumber,
  summarizeCart,
} from "@/lib/wholesale";
import { getContentLive } from "@/pages/api/admin/content";

export default async function handler(req, res) {
  const customer = await authenticateCustomer(req);
  if (!customer) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method === "GET") {
    const orders = await getOrders();
    const customerOrders = orders
      .filter((o) => o.customerId === customer.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return res.status(200).json({ success: true, orders: customerOrders });
  }

  if (req.method === "POST") {
    try {
      const { sessionId } = req.body || {};
      if (!sessionId) {
        return res.status(400).json({
          error: "Stripe payment is required to place a wholesale order.",
        });
      }

      const { stripe } = await getStripeContext();
      if (!stripe) {
        return res.status(500).json({ error: "Stripe is not configured on the server." });
      }
      const session = await stripe.checkout.sessions.retrieve(String(sessionId), {
        expand: ["line_items"],
      });

      if (!session || session.payment_status !== "paid") {
        return res.status(400).json({ error: "Payment has not been completed." });
      }

      if (
        session.metadata?.type !== "wholesale_order" ||
        session.metadata?.customerId !== customer.id
      ) {
        return res.status(403).json({ error: "Invalid payment session for this account." });
      }

      const orders = await getOrders();

      // Prevent duplicate orders if page is refreshed
      const existingOrder = orders.find((o) => o.stripeSessionId === session.id);
      if (existingOrder) {
        return res.status(200).json({
          success: true,
          order: existingOrder,
          alreadyConfirmed: true,
        });
      }

      const cart = Array.isArray(customer.cart) ? customer.cart : [];
      const contentWrap = await getContentLive().catch(() => ({ content: null }));
      const wholesaleConfig = contentWrap?.content?.wholesale || null;
      const offerStatus = getWholesaleOfferStatus(customer, Date.now(), wholesaleConfig);
      const summary = summarizeCart(cart, offerStatus);

      let orderItems = cart.map((item) => {
        const retail = parsePriceNumber(item.price || item.retailPrice);
        const unit = getWholesalePrice(retail);
        const qty = Number(item.qty) || 1;
        return {
          title: item.title,
          sku: item.sku || "",
          image_url: item.image_url || "",
          brand: item.brand || "",
          selectedSize: item.selectedSize || "",
          selectedColor: item.selectedColor || "",
          note: item.note || "",
          retailPrice: item.price || item.retailPrice || "",
          wholesaleUnitPrice: unit,
          qty,
          lineTotal: Math.round(unit * qty * 100) / 100,
        };
      });

      if (orderItems.length === 0 && Array.isArray(session.line_items?.data)) {
        orderItems = session.line_items.data.map((li) => ({
          title: li.description || "Wholesale Product",
          sku: "",
          image_url: "",
          brand: "",
          retailPrice: "",
          wholesaleUnitPrice: (li.price?.unit_amount || 0) / 100,
          qty: li.quantity || 1,
          lineTotal: (li.amount_total || 0) / 100,
        }));
      }

      const paidAmount = (session.amount_total || 0) / 100;
      const stripeShipping = session.shipping_details?.address
        ? [
          session.shipping_details.name,
          session.shipping_details.address.line1,
          session.shipping_details.address.line2,
          session.shipping_details.address.city,
          session.shipping_details.address.postal_code,
          session.shipping_details.address.country,
        ]
          .filter(Boolean)
          .join(", ")
        : "";

      const now = new Date().toISOString();
      const newOrder = {
        id: `ord_${crypto.randomBytes(5).toString("hex")}`,
        orderNumber: `HBS-${Date.now().toString().slice(-6)}`,
        customerId: customer.id,
        customerName: customer.name,
        customerEmail: customer.email,
        businessName: customer.businessName || "",
        items: orderItems,
        totalQty: orderItems.reduce((acc, it) => acc + (Number(it.qty) || 1), 0),
        subtotal: paidAmount || summary.wholesaleTotal || 0,
        minOrderRequired: summary.minOrder,
        paymentMethod: "stripe",
        paymentStatus: "paid",
        stripeSessionId: session.id,
        stripePaymentIntentId:
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id || "",
        currency: String(session.currency || "usd").toUpperCase(),
        shippingAddress:
          String(session.metadata?.shippingAddress || "").trim() || stripeShipping,
        notes: String(session.metadata?.notes || "").trim(),
        status: "pending",
        trackingNumber: "",
        carrier: "",
        createdAt: now,
        updatedAt: now,
      };

      orders.push(newOrder);
      await saveOrders(orders);

      const customers = await getCustomers();
      const idx = customers.findIndex((c) => c.id === customer.id);
      if (idx !== -1) {
        customers[idx] = { ...customers[idx], cart: [] };
        await saveCustomers(customers);
      }

      notifyPaymentConfirmed(newOrder).catch((e) =>
        console.error("Wholesale payment notify error:", e?.message)
      );

      return res.status(201).json({ success: true, order: newOrder });
    } catch (err) {
      console.error("Create Stripe wholesale order error:", err);
      return res.status(500).json({ error: err.message || "Failed to confirm order." });
    }
  }

  res.setHeader("Allow", ["GET", "POST"]);
  return res.status(405).json({ error: "Method not allowed" });
}