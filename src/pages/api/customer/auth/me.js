// src/pages/api/customer/auth/me.js
import { authenticateCustomer, sanitizeCustomer } from "@/lib/customerAuth";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const customer = await authenticateCustomer(req);
  if (!customer) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  res.setHeader("Cache-Control", "no-store, max-age=0");
  return res.status(200).json({
    success: true,
    customer: sanitizeCustomer(customer),
  });
}