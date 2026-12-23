// src/pages/api/admin/orders.js
import { authenticateRequest } from "@/lib/adminAuth";
import { getOrders, saveOrders, getSupportMessages } from "@/lib/customerAuth";
import { notifyOrderUpdated } from "@/lib/notifications";

const ALLOWED_STATUSES = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];

function attachOrderIssues(order, supportMessages) {
  const matching = (supportMessages || []).filter(
    (m) =>
      (m.type === "issue_report" || m.orderId || m.orderNumber) &&
      ((m.orderId && m.orderId === order.id) ||
        (m.orderNumber && m.orderNumber === order.orderNumber))
  );
  const issues = matching.map((m) => ({
    id: m.id,
    status: m.status || "Open",
    subject: m.subject || "Issue Report",
    createdAt: m.createdAt,
    reportedItems: Array.isArray(m.reportedItems) ? m.reportedItems : [],
    explanation: m.explanation || m.message || "",
  }));
  return {
    ...order,
    issues,
    issueCount: issues.length,
    hasIssue: issues.length > 0,
    hasOpenIssue: issues.some(
      (i) => !["resolved", "closed"].includes(String(i.status || "").toLowerCase())
    ),
  };
}

export default async function handler(req, res) {
  const decoded = authenticateRequest(req);
  if (!decoded) return res.status(401).json({ error: "Unauthorized" });

  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method === "GET") {
    const [allOrders, supportMessages] = await Promise.all([
      getOrders(),
      getSupportMessages(),
    ]);
    const orders = allOrders
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((order) => attachOrderIssues(order, supportMessages));
    return res.status(200).json({ success: true, orders });
  }

  if (req.method === "PUT") {
    const { orderId, status, trackingNumber, carrier } = req.body || {};
    if (!orderId) return res.status(400).json({ error: "orderId is required" });

    const [orders, supportMessages] = await Promise.all([
      getOrders(),
      getSupportMessages(),
    ]);
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return res.status(404).json({ error: "Order not found" });

    const prev = { ...orders[idx] };
    const changes = {};
    if (status && ALLOWED_STATUSES.includes(status) && status !== prev.status) {
      orders[idx].status = status;
      changes.status = status;
    }
    if (trackingNumber !== undefined) {
      const nextTrack = String(trackingNumber).trim();
      if (nextTrack !== String(prev.trackingNumber || "")) {
        changes.trackingNumber = nextTrack;
      }
      orders[idx].trackingNumber = nextTrack;
    }
    if (carrier !== undefined) {
      const nextCarrier = String(carrier).trim();
      if (nextCarrier !== String(prev.carrier || "")) {
        changes.carrier = nextCarrier;
      }
      orders[idx].carrier = nextCarrier;
    }
    orders[idx].updatedAt = new Date().toISOString();

    await saveOrders(orders);

    if (changes.status || changes.trackingNumber || changes.carrier) {
      notifyOrderUpdated(orders[idx], changes).catch((e) =>
        console.error("Order update email error:", e?.message)
      );
    }

    return res.status(200).json({
      success: true,
      order: attachOrderIssues(orders[idx], supportMessages),
    });
  }

  res.setHeader("Allow", ["GET", "PUT"]);
  return res.status(405).json({ error: "Method not allowed" });
}