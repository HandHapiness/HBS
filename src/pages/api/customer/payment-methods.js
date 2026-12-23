// src/pages/api/customer/payment-methods.js
// Manages saved customer payment preferences & tokenized Stripe card linking (NEVER stores raw card numbers/CVV!).
import crypto from "crypto";
import { authenticateCustomer, getCustomers, saveCustomers } from "@/lib/customerAuth";
import { getStripeContext } from "@/lib/stripeClient";

function isRawCardLike(str) {
  const digits = String(str || "").replace(/\D/g, "");
  return digits.length >= 12 && digits.length <= 19;
}

export default async function handler(req, res) {
  const authed = await authenticateCustomer(req);
  if (!authed) return res.status(401).json({ error: "Unauthorized" });

  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method === "GET") {
    const methods = Array.isArray(authed.savedPaymentMethods) ? authed.savedPaymentMethods : [];
    const { enabled: stripeEnabled } = await getStripeContext();
    return res.status(200).json({
      success: true,
      methods,
      defaultPaymentGateway: authed.defaultPaymentGateway || "stripe",
      stripeSetupAvailable: stripeEnabled,
    });
  }

  if (req.method === "POST") {
    const { action } = req.body || {};

    // Real Stripe Setup Checkout Session (PCI-compliant card vaulting hosted by Stripe)
    if (action === "start_stripe_setup") {
      try {
        const { stripe, enabled } = await getStripeContext();
        if (!enabled || !stripe) {
          return res.status(400).json({ error: "Stripe is not configured on this store yet." });
        }

        const customers = await getCustomers();
        const idx = customers.findIndex((c) => c.id === authed.id);
        let stripeCustomerId = authed.stripeCustomerId || "";

        if (!stripeCustomerId) {
          const sc = await stripe.customers.create({
            email: authed.email,
            name: authed.name,
            metadata: { hbsCustomerId: String(authed.id) },
          });
          stripeCustomerId = sc.id;
          if (idx !== -1) {
            customers[idx] = { ...customers[idx], stripeCustomerId };
            await saveCustomers(customers);
          }
        }

        const protocol = req.headers["x-forwarded-proto"] || "http";
        const host = req.headers.host;
        const origin = `${protocol}://${host}`;

        const session = await stripe.checkout.sessions.create({
          mode: "setup",
          payment_method_types: ["card"],
          customer: stripeCustomerId,
          success_url: `${origin}/account?tab=payments&setup=success&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/account?tab=payments&setup=canceled`,
        });

        return res.status(200).json({ success: true, url: session.url });
      } catch (err) {
        return res.status(500).json({ error: err.message || "Failed to start Stripe card setup." });
      }
    }

    // Complete Stripe Setup session and store safe metadata ONLY (brand + last4 + pmId)
    if (action === "confirm_stripe_setup") {
      try {
        const sessionId = String(req.body?.sessionId || "").trim();
        if (!sessionId || !sessionId.startsWith("cs_")) {
          return res.status(400).json({ error: "Invalid setup session ID." });
        }
        const { stripe } = await getStripeContext();
        if (!stripe) return res.status(400).json({ error: "Stripe is not configured." });

        const session = await stripe.checkout.sessions.retrieve(sessionId, {
          expand: ["setup_intent.payment_method"],
        });
        if (!session || session.customer !== authed.stripeCustomerId) {
          return res.status(403).json({ error: "Setup session does not belong to this account." });
        }
        const pm = session.setup_intent?.payment_method;
        if (!pm || typeof pm !== "object" || !pm.id) {
          return res.status(400).json({ error: "No linked card found in setup session." });
        }

        const customers = await getCustomers();
        const idx = customers.findIndex((c) => c.id === authed.id);
        if (idx === -1) return res.status(404).json({ error: "Customer not found." });

        const existing = Array.isArray(customers[idx].savedPaymentMethods)
          ? customers[idx].savedPaymentMethods
          : [];
        if (!existing.some((m) => m.stripePaymentMethodId === pm.id)) {
          existing.unshift({
            id: `pm_${crypto.randomBytes(4).toString("hex")}`,
            type: "stripe_card",
            label: `${String(pm.card?.brand || "Card").toUpperCase()} •••• ${pm.card?.last4 || "0000"}`,
            brand: pm.card?.brand || "card",
            last4: pm.card?.last4 || "",
            expMonth: pm.card?.exp_month || "",
            expYear: pm.card?.exp_year || "",
            stripePaymentMethodId: pm.id,
            createdAt: new Date().toISOString(),
          });
        }
        customers[idx] = {
          ...customers[idx],
          savedPaymentMethods: existing,
          defaultPaymentGateway: "stripe",
        };
        await saveCustomers(customers);
        return res.status(200).json({ success: true, methods: existing });
      } catch (err) {
        return res.status(500).json({ error: err.message || "Failed to confirm card link." });
      }
    }

    // Save PayPal email preference (no password or raw card data!)
    if (action === "add_paypal") {
      const paypalEmail = String(req.body?.paypalEmail || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(paypalEmail)) {
        return res.status(400).json({ error: "Please enter a valid PayPal email address." });
      }
      const customers = await getCustomers();
      const idx = customers.findIndex((c) => c.id === authed.id);
      if (idx === -1) return res.status(404).json({ error: "Customer not found." });

      const existing = Array.isArray(customers[idx].savedPaymentMethods)
        ? customers[idx].savedPaymentMethods
        : [];
      const entry = {
        id: `pm_${crypto.randomBytes(4).toString("hex")}`,
        type: "paypal",
        label: `PayPal (${paypalEmail})`,
        paypalEmail,
        createdAt: new Date().toISOString(),
      };
      const filtered = existing.filter((m) => !(m.type === "paypal" && m.paypalEmail === paypalEmail));
      const next = [entry, ...filtered].slice(0, 10);
      customers[idx] = {
        ...customers[idx],
        savedPaymentMethods: next,
        defaultPaymentGateway: req.body?.setDefault ? "paypal" : customers[idx].defaultPaymentGateway || "paypal",
      };
      await saveCustomers(customers);
      return res.status(201).json({ success: true, methods: next });
    }

    // Guard against any accidental raw card payload
    if (isRawCardLike(req.body?.cardNumber || req.body?.label)) {
      return res.status(400).json({
        error: "For your security, full card numbers are never saved on our server. Use 'Link Card via Stripe' instead.",
      });
    }

    if (action === "set_default_gateway") {
      const gw = req.body?.gateway === "paypal" ? "paypal" : "stripe";
      const customers = await getCustomers();
      const idx = customers.findIndex((c) => c.id === authed.id);
      if (idx !== -1) {
        customers[idx] = { ...customers[idx], defaultPaymentGateway: gw };
        await saveCustomers(customers);
      }
      return res.status(200).json({ success: true, defaultPaymentGateway: gw });
    }

    return res.status(400).json({ error: "Invalid payment method action." });
  }

  if (req.method === "DELETE") {
    const id = String(req.query.id || req.body?.id || "").trim();
    if (!id) return res.status(400).json({ error: "Payment method id is required." });

    const customers = await getCustomers();
    const idx = customers.findIndex((c) => c.id === authed.id);
    if (idx === -1) return res.status(404).json({ error: "Customer not found." });

    const existing = Array.isArray(customers[idx].savedPaymentMethods)
      ? customers[idx].savedPaymentMethods
      : [];
    const target = existing.find((m) => m.id === id);
    if (target?.type === "stripe_card" && target.stripePaymentMethodId) {
      try {
        const { stripe } = await getStripeContext();
        if (stripe) await stripe.paymentMethods.detach(target.stripePaymentMethodId);
      } catch {}
    }

    const next = existing.filter((m) => m.id !== id);
    customers[idx] = { ...customers[idx], savedPaymentMethods: next };
    await saveCustomers(customers);
    return res.status(200).json({ success: true, methods: next });
  }

  res.setHeader("Allow", ["GET", "POST", "DELETE"]);
  return res.status(405).json({ error: "Method not allowed" });
}
