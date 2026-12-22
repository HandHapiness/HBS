// src/pages/api/customer/orders.js
import crypto from "crypto";
import Stripe from "stripe";
import {
  authenticateCustomer,
  getCustomers,
  saveCustomers,
  getOrders,
  saveOrders,
  sanitizeCustomer,
} from "@/lib/customerAuth";
import {
  getWholesaleOfferStatus,
  getWholesalePrice,
  parsePriceNumber,
  summarizeCart,
} from "@/lib/wholesale";

export default async function handler(req, res) {
  const authed = await authenticateCustomer(req);
  if (!authed) return res.status(401).json({ error: "Unauthorized" });

  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method === "GET") {
    const allOrders = await getOrders();
    const myOrders = allOrders
      .filter((o) => o.customerId === authed.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return res.status(200).json({ success: true, orders: myOrders });
  }

  if (req.method === "POST") {
    const { action } = req.body || {};

    // Reorder: copy an existing order's items back into the customer's wholesale cart
    if (action === "reorder") {
      const { orderId } = req.body || {};
      const orders = await getOrders();
      const order = orders.find((o) => o.id === orderId && o.customerId === authed.id);
      if (!order) return res.status(404).json({ error: "Order not found." });

      const customers = await getCustomers();
      const idx = customers.findIndex((c) => c.id === authed.id);
      if (idx === -1) return res.status(404).json({ error: "Account not found." });

      const customer = customers[idx];
      if (!Array.isArray(customer.cart)) customer.cart = [];

      for (const item of order.items || []) {
        const existing = customer.cart.find((c) => c.key === item.key);
        if (existing) {
          existing.qty = (existing.qty || 1) + (item.qty || 1);
        } else {
          customer.cart.push({
            key: item.key,
            title: item.title,
            sku: item.sku || "",
            price: item.retailPriceFormatted || `$${item.retailUnitPrice}`,
            image_url: item.image_url || "",
            product_url: item.product_url || "",
            brand: item.brand || "",
            qty: item.qty || 1,
          });
        }
      }

      await saveCustomers(customers);
      return res.status(200).json({ success: true, customer: sanitizeCustomer(customer) });
    }

    // Place a wholesale order from the customer's cart
    const customers = await getCustomers();
    const idx = customers.findIndex((c) => c.id === authed.id);
    if (idx === -1) return res.status(404).json({ error: "Account not found." });

    const customer = customers[idx];
    const cart = Array.isArray(customer.cart) ? customer.cart : [];
    if (cart.length === 0) {
      return res.status(400).json({ error: "Your wholesale cart is empty." });
    }

    const offer = getWholesaleOfferStatus(customer);
    const summary = summarizeCart(cart, offer);

    if (!summary.meetsMinimum) {
      return res.status(400).json({
        error: offer.isPromoActive
          ? `Welcome wholesale offer requires a $${summary.minOrder} minimum order total. Add $${summary.remainingToMin.toFixed(2)} more to unlock 50% off wholesale pricing.`
          : `Your 7-day welcome offer has expired. Wholesale pricing now requires a $${summary.minOrder} minimum order total. Add $${summary.remainingToMin.toFixed(2)} more.`,
        minOrder: summary.minOrder,
        wholesaleTotal: summary.wholesaleTotal,
        remainingToMin: summary.remainingToMin,
      });
    }

    const now = new Date().toISOString();
    const orderNumber = `HBS-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const orderItems = cart.map((item) => {
      const retailUnitPrice = parsePriceNumber(item.price);
      const wholesaleUnitPrice = getWholesalePrice(retailUnitPrice);
      const qty = Math.max(1, parseInt(item.qty, 10) || 1);
      return {
        key: item.key,
        title: item.title,
        sku: item.sku || "",
        image_url: item.image_url || "",
        product_url: item.product_url || "",
        brand: item.brand || "",
        qty,
        retailUnitPrice,
        retailPriceFormatted: item.price || `$${retailUnitPrice}`,
        wholesaleUnitPrice,
        lineTotal: Math.round(wholesaleUnitPrice * qty * 100) / 100,
      };
    });

    const newOrder = {
      id: `ord_${crypto.randomBytes(6).toString("hex")}`,
      orderNumber,
      customerId: customer.id,
      customerName: customer.name,
      customerEmail: customer.email,
      businessName: customer.businessName || "",
      orderType: "wholesale",
      promoApplied: offer.isPromoActive,
      minOrderApplied: summary.minOrder,
      items: orderItems,
      retailTotal: summary.retailTotal,
      wholesaleTotal: summary.wholesaleTotal,
      savings: summary.savings,
      total: summary.wholesaleTotal,
      status: "Pending",
      trackingNumber: "",
      carrier: "DHL / FedEx",
      notes: String(req.body?.notes || "").trim(),
      createdAt: now,
      updatedAt: now,
    };

    const orders = await getOrders();
    orders.unshift(newOrder);
    await saveOrders(orders);

    // Clear customer cart after placing order
    customer.cart = [];
    await saveCustomers(customers);

    // Optional: if Stripe is configured, offer checkout redirect URL
    let checkoutUrl = null;
    if (process.env.STRIPE_SECRET_KEY && req.body?.useStripe) {
      try {
        const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
          apiVersion: "2023-10-16",
        });
        const protocol = req.headers["x-forwarded-proto"] || "http";
        const host = req.headers.host;
        const origin = `${protocol}://${host}`;
        const session = await stripe.checkout.sessions.create({
          payment_method_types: ["card"],
          customer_email: customer.email,
          line_items: orderItems.map((item) => ({
            price_data: {
              currency: "usd",
              product_data: {
                name: `${item.title} (Wholesale 50% Off)`,
                images: item.image_url
                  ? [item.image_url.startsWith("http") ? item.image_url : `${origin}${item.image_url}`]
                  : [],
              },
              unit_amount: Math.round(item.wholesaleUnitPrice * 100),
            },
            quantity: item.qty,
          })),
          mode: "payment",
          success_url: `${origin}/account?tab=orders&order=${orderNumber}&paid=1`,
          cancel_url: `${origin}/account?tab=cart`,
          metadata: { orderId: newOrder.id, orderNumber },
        });
        checkoutUrl = session.url;
      } catch (stripeErr) {
        console.error("Stripe wholesale session skipped:", stripeErr.message);
      }
    }

    return res.status(201).json({
      success: true,
      order: newOrder,
      customer: sanitizeCustomer(customer),
      checkoutUrl,
    });
  }

  res.setHeader("Allow", ["GET", "POST"]);
  return res.status(405).json({ error: "Method not allowed" });
}