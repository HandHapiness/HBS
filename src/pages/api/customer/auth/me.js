import { authenticateCustomer, sanitizeCustomer } from "@/lib/customerAuth";

export default function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const customer = authenticateCustomer(req);
  if (!customer) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  return res.status(200).json({
    success: true,
    customer: sanitizeCustomer(customer),
  });
}
