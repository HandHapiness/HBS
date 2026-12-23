// src/pages/api/checkout/confirm.js
// Confirms a retail Stripe Checkout session on /success and sends Payment Confirmed notifications once.
import { getStripeContext } from "@/lib/stripeClient";
import { getOrders, saveOrders } from "@/lib/customerAuth";
import { notifyPaymentConfirmed } from "@/lib/notifications";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const sessionId = String(req.body?.sessionId || "").trim();
  if (!sessionId || !sessionId.startsWith("cs_")) {
    return res.status(400).json({ error: "Valid Stripe session ID is required." });
  }

  try {
    const { stripe } = await getStripeContext();
    if (!stripe) {
      return res.status(500).json({ error: "Stripe is not configured." });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!session || session.payment_status !== "paid") {
      return res.status(400).json({ error: "Payment is not completed yet." });
    }

    const orders = await getOrders();
    const idx = orders.findIndex(
      (o) =>
        o.stripeSessionId === sessionId ||
        (session.metadata?.orderNumber && o.orderNumber === session.metadata.orderNumber)
    );

    if (idx === -1) {
      return res.status(200).json({
        success: true,
        paid: true,
        orderNumber: session.metadata?.orderNumber || "",
      });
    }

    if (orders[idx].paymentStatus === "paid") {
      return res.status(200).json({
        success: true,
        paid: true,
        orderNumber: orders[idx].orderNumber,
        alreadyConfirmed: true,
      });
    }

    orders[idx].paymentStatus = "paid";
    orders[idx].status = "Processing";
    orders[idx].stripeSessionId = sessionId;
    orders[idx].stripePaymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id || "";
    orders[idx].updatedAt = new Date().toISOString();
    await saveOrders(orders);

    notifyPaymentConfirmed(orders[idx]).catch((e) => console.error("Stripe confirm notify err:", e?.message));

    return res.status(200).json({
      success: true,
      paid: true,
      orderNumber: orders[idx].orderNumber,
    });
  } catch (err) {
    console.error("Stripe confirm error:", err);
    return res.status(500).json({ error: err.message || "Failed to confirm payment." });
  }
}
