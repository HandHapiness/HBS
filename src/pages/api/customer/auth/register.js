// src/pages/api/customer/auth/register.js
import crypto from "crypto";
import {
  getCustomers,
  saveCustomers,
  generateSalt,
  hashPassword,
  signCustomerToken,
  sanitizeCustomer,
} from "@/lib/customerAuth";
import { WELCOME_DURATION_MS } from "@/lib/wholesale";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      name,
      email,
      password,
      businessName = "",
      shippingAddress = "",
      phone = "",
    } = req.body || {};
    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanShippingAddress = String(shippingAddress || "").trim();
    const cleanPhone = String(phone || "").trim();

    if (!cleanName || !cleanEmail || !password) {
      return res.status(400).json({ error: "Name, email, and password are required." });
    }
    if (!cleanShippingAddress) {
      return res.status(400).json({ error: "Shipping address is required." });
    }
    if (!/\S+@\S+\.\S+/.test(cleanEmail)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const customers = await getCustomers();
    if (customers.some((c) => c.email.toLowerCase() === cleanEmail)) {
      return res.status(400).json({ error: "An account with this email already exists." });
    }

    const now = new Date();
    const offerExpiresAt = new Date(now.getTime() + WELCOME_DURATION_MS).toISOString();
    const salt = generateSalt();
    const passwordHash = hashPassword(String(password), salt);

    const newCustomer = {
      id: `cust_${crypto.randomBytes(6).toString("hex")}`,
      name: cleanName,
      email: cleanEmail,
      businessName: String(businessName || "").trim(),
      phone: cleanPhone,
      shippingAddress: cleanShippingAddress,
      salt,
      passwordHash,
      createdAt: now.toISOString(),
      offerExpiresAt,
      savedProducts: [],
      watchlist: [],
      cart: [],
    };

    customers.push(newCustomer);
    await saveCustomers(customers);

    const token = signCustomerToken(newCustomer);
    return res.status(201).json({
      success: true,
      token,
      customer: sanitizeCustomer(newCustomer),
    });
  } catch (err) {
    console.error("Customer register error:", err);
    return res.status(500).json({ error: "Failed to create account: " + err.message });
  }
}