// src/lib/stripeClient.js
// Cached Stripe client factory so checkout sessions reuse warm SDK instances and connections.
import Stripe from "stripe";
import { getRuntimeIntegrations } from "./integrationsStore";

let cachedKey = "";
let cachedClient = null;

export async function getStripeContext() {
  const rt = await getRuntimeIntegrations();
  const apiKey = rt.stripe.secretKey || process.env.STRIPE_SECRET_KEY || "";
  const enabled = Boolean(rt.stripe.enabled && apiKey);
  const currency = String(rt.stripe.currency || "usd").toLowerCase();

  if (!apiKey) {
    return { stripe: null, enabled: false, currency, config: rt.stripe };
  }

  if (cachedClient && cachedKey === apiKey) {
    return { stripe: cachedClient, enabled, currency, config: rt.stripe };
  }

  cachedKey = apiKey;
  cachedClient = new Stripe(apiKey, {
    maxNetworkRetries: 1,
    timeout: 10000,
  });

  return { stripe: cachedClient, enabled, currency, config: rt.stripe };
}
