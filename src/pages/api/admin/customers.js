// src/pages/api/admin/customers.js
import { authenticateRequest } from "@/lib/adminAuth";
import { getCustomers, getOrders, getSupportMessages } from "@/lib/customerAuth";

export default async function handler(req, res) {
  const decoded = authenticateRequest(req);
  if (!decoded) return res.status(401).json({ error: "Unauthorized" });

  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store, max-age=0");

  try {
    const [customers, orders, supportMessages] = await Promise.all([
      getCustomers(),
      getOrders(),
      getSupportMessages(),
    ]);

    const summaries = customers.map((c) => {
      const emailLower = String(c.email || "").trim().toLowerCase();
      const custOrders = orders
        .filter(
          (o) =>
            o.customerId === c.id ||
            (emailLower && String(o.customerEmail || "").trim().toLowerCase() === emailLower)
        )
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

      const activeOrders = custOrders.filter(
        (o) => String(o.status || "").toLowerCase() !== "cancelled"
      );

      let totalSpent = 0;
      let totalUnits = 0;
      for (const o of activeOrders) {
        const orderAmount = Number(o.total ?? o.subtotal ?? 0) || 0;
        totalSpent += orderAmount;
        const qty =
          Number(o.totalQty) ||
          (Array.isArray(o.items)
            ? o.items.reduce((sum, it) => sum + (Number(it.qty) || 1), 0)
            : 0);
        totalUnits += qty;
      }

      const issueTickets = supportMessages.filter(
        (m) =>
          (m.type === "issue_report" || m.orderId || m.orderNumber) &&
          (m.customerId === c.id ||
            (emailLower && String(m.customerEmail || "").trim().toLowerCase() === emailLower))
      );

      const fallbackShipping =
        custOrders.find((o) => String(o.shippingAddress || "").trim())?.shippingAddress || "";

      return {
        id: c.id,
        name: c.name || "",
        email: c.email || "",
        businessName: c.businessName || "",
        phone: c.phone || "",
        shippingAddress: c.shippingAddress || fallbackShipping || "",
        createdAt: c.createdAt || null,
        ordersCount: custOrders.length,
        totalSpent: Math.round(totalSpent * 100) / 100,
        totalUnits,
        lastOrderAt: custOrders[0]?.createdAt || null,
        issueCount: issueTickets.length,
      };
    });

    summaries.sort((a, b) => {
      if (b.totalSpent !== a.totalSpent) return b.totalSpent - a.totalSpent;
      if (b.ordersCount !== a.ordersCount) return b.ordersCount - a.ordersCount;
      return Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0);
    });

    return res.status(200).json({ success: true, customers: summaries });
  } catch (err) {
    console.error("Failed to load admin customers:", err);
    return res.status(500).json({ error: "Failed to load customers." });
  }
}
