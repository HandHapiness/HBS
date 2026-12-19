import { authenticateRequest } from "@/lib/adminAuth";
import { getOrders, saveOrders } from "@/lib/customerAuth";

const ALLOWED_STATUSES = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];

export default function handler(req, res) {
  const decoded = authenticateRequest(req);
  if (!decoded) return res.status(401).json({ error: "Unauthorized" });

  if (req.method === "GET") {
    const orders = getOrders().sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
    return res.status(200).json({ success: true, orders });
  }

  if (req.method === "PUT") {
    const { orderId, status, trackingNumber, carrier } = req.body || {};
    if (!orderId) return res.status(400).json({ error: "orderId is required" });

    const orders = getOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return res.status(404).json({ error: "Order not found" });

    if (status && ALLOWED_STATUSES.includes(status)) {
      orders[idx].status = status;
    }
    if (trackingNumber !== undefined) {
      orders[idx].trackingNumber = String(trackingNumber).trim();
    }
    if (carrier !== undefined) {
      orders[idx].carrier = String(carrier).trim();
    }
    orders[idx].updatedAt = new Date().toISOString();

    saveOrders(orders);
    return res.status(200).json({ success: true, order: orders[idx] });
  }

  res.setHeader("Allow", ["GET", "PUT"]);
  return res.status(405).json({ error: "Method not allowed" });
}
