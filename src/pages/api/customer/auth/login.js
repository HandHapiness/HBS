// src/pages/api/customer/auth/login.js
import {
  getCustomers,
  hashPassword,
  signCustomerToken,
  sanitizeCustomer,
} from "@/lib/customerAuth";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!cleanEmail || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const customers = await getCustomers();
    const customer = customers.find((c) => c.email.toLowerCase() === cleanEmail);
    if (!customer) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const hash = hashPassword(String(password), customer.salt);
    if (hash !== customer.passwordHash) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = signCustomerToken(customer);
    return res.status(200).json({
      success: true,
      token,
      customer: sanitizeCustomer(customer),
    });
  } catch (err) {
    console.error("Customer login error:", err);
    return res.status(500).json({ error: "Login failed." });
  }
}