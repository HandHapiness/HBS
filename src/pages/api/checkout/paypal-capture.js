// src/pages/api/checkout/paypal-capture.js
import { capturePayPalOrder } from "@/lib/paypalClient";
import { getOrders, saveOrders } from "@/lib/customerAuth";
import { notifyPaymentConfirmed } from "@/lib/notifications";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { token, orderId } = req.body || {};
  const paypalOrderId = String(token || orderId || "").trim();
  if (!paypalOrderId) {
    return res.status(400).json({ error: "PayPal order token is required." });
  }

  try {
    const orders = await getOrders();
    const idx = orders.findIndex((o) => o.paypalOrderId === paypalOrderId);
    if (idx === -1) {
      return res.status(404).json({ error: "Order not found." });
    }

    if (orders[idx].paymentStatus === "paid") {
      return res.status(200).json({ success: true, order: orders[idx], alreadyConfirmed: true });
    }

    const capture = await capturePayPalOrder(paypalOrderId);
    if (capture.status !== "COMPLETED") {
      return res.status(400).json({ error: "PayPal payment was not completed." });
    }

    orders[idx].paymentStatus = "paid";
    orders[idx].status = "Processing";
    orders[idx].paypalCaptureId = capture.captureId || "";
    orders[idx].updatedAt = new Date().toISOString();
    await saveOrders(orders);

    // Notify customer + admins (fire-and-forget)
    notifyPaymentConfirmed(orders[idx]).catch((e) => console.error("PayPal confirm notify err:", e?.message));

    return res.status(200).json({ success: true, order: orders[idx] });
  } catch (err) {
    console.error("PayPal capture error:", err);
    return res.status(500).json({ error: err.message || "Failed to capture PayPal payment." });
  }
}
