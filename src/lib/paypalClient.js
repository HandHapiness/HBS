// src/lib/paypalClient.js
// Fast cached PayPal REST API client (OAuth2 token reuse, Orders v2 create & capture).
import { getRuntimeIntegrations } from "./integrationsStore";
import { getContentLive } from "@/pages/api/admin/content";
import { sanitizeBranding } from "./branding";

let tokenCache = {
  key: "",
  accessToken: "",
  expiresAt: 0,
};

function getPayPalBaseUrl(mode) {
  return mode === "sandbox"
    ? "https://api-m.sandbox.paypal.com"
    : "https://api-m.paypal.com";
}

export async function getPayPalConfig() {
  const rt = await getRuntimeIntegrations();
  const p = rt.paypal;
  return {
    ...p,
    ready: Boolean(p.enabled && p.clientId && p.clientSecret),
    baseUrl: getPayPalBaseUrl(p.mode),
  };
}

export async function getPayPalAccessToken() {
  const cfg = await getPayPalConfig();
  if (!cfg.clientId || !cfg.clientSecret) {
    throw new Error("PayPal credentials are not configured.");
  }

  const cacheKey = `${cfg.mode}:${cfg.clientId}`;
  if (
    tokenCache.key === cacheKey &&
    tokenCache.accessToken &&
    tokenCache.expiresAt > Date.now() + 30000
  ) {
    return { accessToken: tokenCache.accessToken, baseUrl: cfg.baseUrl, currency: cfg.currency };
  }

  const auth = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
  const res = await fetch(`${cfg.baseUrl}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "Failed to authenticate with PayPal");
  }

  tokenCache = {
    key: cacheKey,
    accessToken: data.access_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 3000) * 1000,
  };

  return { accessToken: data.access_token, baseUrl: cfg.baseUrl, currency: cfg.currency };
}

export async function createPayPalOrder({
  amount,
  currency,
  referenceId,
  description,
  returnUrl,
  cancelUrl,
}) {
  const { accessToken, baseUrl, currency: defaultCurrency } = await getPayPalAccessToken();
  const finalCurrency = String(currency || defaultCurrency || "USD").toUpperCase();
  const value = Number(amount || 0).toFixed(2);

  if (Number(value) <= 0) {
    throw new Error("Order total must be greater than zero.");
  }

  const contentWrap = await getContentLive().catch(() => ({ content: null }));
  const branding = sanitizeBranding(contentWrap?.content?.header);

  const res = await fetch(`${baseUrl}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: String(referenceId || "hbs-order").slice(0, 120),
          description: String(description || `${branding.brandCompactName} Order`).slice(0, 120),
          amount: {
            currency_code: finalCurrency,
            value,
          },
        },
      ],
      application_context: {
        brand_name: branding.brandCompactName.slice(0, 127),
        user_action: "PAY_NOW",
        shipping_preference: "NO_SHIPPING",
        return_url: returnUrl,
        cancel_url: cancelUrl,
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id) {
    throw new Error(data.message || data.details?.[0]?.description || "PayPal order creation failed");
  }

  const approveLink = (data.links || []).find((l) => l.rel === "approve")?.href || "";
  return { id: data.id, approveUrl: approveLink, status: data.status };
}

export async function capturePayPalOrder(paypalOrderId) {
  const cleanId = String(paypalOrderId || "").trim();
  if (!cleanId || !/^[A-Z0-9_-]{6,64}$/i.test(cleanId)) {
    throw new Error("Invalid PayPal order ID.");
  }
  const { accessToken, baseUrl } = await getPayPalAccessToken();
  const res = await fetch(`${baseUrl}/v2/checkout/orders/${encodeURIComponent(cleanId)}/capture`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Handle already-captured orders cleanly
    if (data?.details?.[0]?.issue === "ORDER_ALREADY_CAPTURED") {
      return { alreadyCaptured: true, status: "COMPLETED", raw: data };
    }
    throw new Error(data.message || "PayPal payment capture failed");
  }
  return {
    alreadyCaptured: false,
    status: data.status,
    captureId: data.purchase_units?.[0]?.payments?.captures?.[0]?.id || "",
    raw: data,
  };
}
