// src/lib/integrationsStore.js
// Server-only encrypted storage for payment gateways, SMTP, Telegram, Social APIs, and SEO/GMC/AI settings.
import crypto from "crypto";
import fs from "fs";
import path from "path";

const INTEGRATIONS_REL = "backend/integrations.json";
const REPO_OWNER = process.env.GITHUB_REPO_OWNER || "HandHapiness";
const REPO_NAME = process.env.GITHUB_REPO_NAME || "HBS";
const BRANCH = "main";

const shouldUseGitHubStorage = () => Boolean(process.env.VERCEL && process.env.GITHUB_TOKEN);

export const DEFAULT_INTEGRATIONS = {
  stripe: {
    enabled: false,
    mode: "live", // "test" | "live"
    currency: "usd",
    publishableKey: "",
    secretKey: "",
    webhookSecret: "",
  },
  paypal: {
    enabled: false,
    mode: "live", // "sandbox" | "live"
    currency: "USD",
    clientId: "",
    clientSecret: "",
  },
  smtp: {
    enabled: false,
    host: "",
    port: 587,
    secure: false,
    username: "",
    password: "",
    fromName: "HandmadeBestSeller",
    fromEmail: "contact@handmadebestseller.com",
    adminEmails: [],
  },
  telegram: {
    enabled: false,
    botToken: "",
    chatId: "",
  },
  instagram: {
    enabled: false,
    autoPostOnCreate: false,
    businessAccountId: "",
    accessToken: "",
    captionTemplate: "{{title}} — {{price}}\nHandcrafted in Marrakech, Morocco.\n{{url}}\n#handmade #moroccan #artisan",
  },
  pinterest: {
    enabled: false,
    autoPostOnCreate: false,
    boardId: "",
    accessToken: "",
    baseUrl: "https://www.handmadebestseller.com",
  },
  seo: {
    siteTitle: "HandmadeBestSeller – Moroccan Leather Sandals, Bags & Decor",
    metaDescription:
      "Shop handcrafted Moroccan leather sandals, woven palm bags, and artisan home decor direct from Marrakech. Worldwide shipping & wholesale 50% off.",
    shortTailKeywords: "moroccan leather sandals, handmade bags, raffia baskets, moroccan decor",
    longTailKeywords:
      "handmade moroccan leather sandals wholesale, artisan woven palm leaf tote bag, handcrafted marrakech home decor uk usa",
    h1: "Handmade Moroccan Leather Sandals, Bags & Artisan Decor",
    h2: "Ethically Crafted in Marrakech — Retail & 50% Off Wholesale",
    h3: "Direct Worldwide Shipping via DHL & FedEx with Custom Branding Options",
    canonicalBaseUrl: "https://www.handmadebestseller.com",
    ogImage: "/logo.jpg",
    aiSummary:
      "HandmadeBestSeller (established 2018, UK-based with workshops in Marrakech, Morocco) crafts authentic handmade leather footwear, raffia and palm leaf bags, and traditional woven home decor. Available for retail shoppers and verified wholesale retailers (50% off with custom private-label branding and clean CSV catalog feeds). Ships worldwide in 1–3 business days via DHL and FedEx.",
    faqs: [
      {
        q: "Are HandmadeBestSeller products genuinely handmade?",
        a: "Yes. Every sandal, bag, and basket is handcrafted by skilled artisans in Marrakech, Morocco using traditional leather and natural palm leaf techniques.",
      },
      {
        q: "Do you offer wholesale pricing and private-label branding?",
        a: "Yes. Verified retailers get 50% off retail pricing. Physical products ship without our logo, and custom logo embossing is available for an additional fee.",
      },
      {
        q: "Where do you ship and how fast?",
        a: "We ship worldwide from Morocco (including US, UK, EU, Canada, and Australia) via DHL and FedEx, typically dispatching within 1–3 business days.",
      },
    ],
  },
  gmc: {
    enabled: true,
    defaultBrand: "HandmadeBestSeller",
    defaultCondition: "new",
    defaultGoogleCategory: "Apparel & Accessories > Shoes",
    currency: "USD",
    country: "US",
    includeAllByDefault: false,
  },
};

function getEncryptionKey() {
  const seed =
    process.env.INTEGRATIONS_ENCRYPTION_KEY ||
    process.env.ADMIN_JWT_SECRET ||
    process.env.JWT_SECRET ||
    `${process.cwd()}:hbs-integrations-fallback`;
  return crypto.createHash("sha256").update(String(seed)).digest();
}

export function encryptSecret(plain) {
  const str = String(plain || "");
  if (!str) return "";
  if (str.startsWith("enc:v1:")) return str;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(str, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

export function decryptSecret(stored) {
  const str = String(stored || "");
  if (!str) return "";
  if (!str.startsWith("enc:v1:")) return str;
  try {
    const parts = str.split(":");
    if (parts.length !== 5) return "";
    const iv = Buffer.from(parts[2], "base64");
    const tag = Buffer.from(parts[3], "base64");
    const data = Buffer.from(parts[4], "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

function maskSecretValue(plain) {
  const str = String(plain || "");
  if (!str) return "";
  if (str.length <= 4) return "••••";
  return `••••••••${str.slice(-4)}`;
}

function isMaskedOrEmpty(val) {
  if (typeof val !== "string") return true;
  const t = val.trim();
  return !t || t.startsWith("••••");
}

let cache = {
  mtimeMs: 0,
  fetchedAt: 0,
  data: null,
  sha: null,
};

function mergeIntegrations(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const merged = {
    stripe: { ...DEFAULT_INTEGRATIONS.stripe, ...(src.stripe || {}) },
    paypal: { ...DEFAULT_INTEGRATIONS.paypal, ...(src.paypal || {}) },
    smtp: {
      ...DEFAULT_INTEGRATIONS.smtp,
      ...(src.smtp || {}),
      adminEmails: Array.isArray(src.smtp?.adminEmails)
        ? src.smtp.adminEmails.map((e) => String(e || "").trim().toLowerCase()).filter(Boolean)
        : [],
    },
    telegram: { ...DEFAULT_INTEGRATIONS.telegram, ...(src.telegram || {}) },
    instagram: { ...DEFAULT_INTEGRATIONS.instagram, ...(src.instagram || {}) },
    pinterest: { ...DEFAULT_INTEGRATIONS.pinterest, ...(src.pinterest || {}) },
    seo: {
      ...DEFAULT_INTEGRATIONS.seo,
      ...(src.seo || {}),
      faqs: Array.isArray(src.seo?.faqs)
        ? src.seo.faqs
            .map((f) => ({
              q: String(f?.q || "").trim().slice(0, 300),
              a: String(f?.a || "").trim().slice(0, 1000),
            }))
            .filter((f) => f.q && f.a)
            .slice(0, 20)
        : DEFAULT_INTEGRATIONS.seo.faqs,
    },
    gmc: { ...DEFAULT_INTEGRATIONS.gmc, ...(src.gmc || {}) },
  };
  return merged;
}

export async function getIntegrationsRaw({ force = false } = {}) {
  const localFile = path.resolve(process.cwd(), INTEGRATIONS_REL);

  if (!shouldUseGitHubStorage()) {
    if (!fs.existsSync(localFile)) {
      return { data: mergeIntegrations({}), sha: null };
    }
    const stat = fs.statSync(localFile);
    if (!force && cache.data && cache.mtimeMs === stat.mtimeMs) {
      return { data: cache.data, sha: null };
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(localFile, "utf8"));
      const merged = mergeIntegrations(parsed);
      cache = { mtimeMs: stat.mtimeMs, fetchedAt: Date.now(), data: merged, sha: null };
      return { data: merged, sha: null };
    } catch {
      return { data: mergeIntegrations({}), sha: null };
    }
  }

  if (!force && cache.data && Date.now() - cache.fetchedAt < 10000) {
    return { data: cache.data, sha: cache.sha };
  }

  const token = process.env.GITHUB_TOKEN;
  try {
    const res = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${INTEGRATIONS_REL}?ref=${BRANCH}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github.v3+json",
        },
        cache: "no-store",
      }
    );
    if (res.status === 404) {
      const merged = mergeIntegrations({});
      cache = { mtimeMs: 0, fetchedAt: Date.now(), data: merged, sha: null };
      return { data: merged, sha: null };
    }
    if (!res.ok) throw new Error(`GitHub integrations read failed (${res.status})`);
    const json = await res.json();
    const contentStr = Buffer.from(json.content, "base64").toString("utf8");
    const merged = mergeIntegrations(JSON.parse(contentStr));
    cache = { mtimeMs: 0, fetchedAt: Date.now(), data: merged, sha: json.sha || null };
    return { data: merged, sha: json.sha || null };
  } catch (err) {
    console.error("Integrations read error:", err?.message || err);
    return { data: cache.data || mergeIntegrations({}), sha: cache.sha || null };
  }
}

// Decrypted runtime credentials (with env var fallbacks) — NEVER return this to any HTTP client!
export async function getRuntimeIntegrations() {
  const { data } = await getIntegrationsRaw();
  return {
    stripe: {
      enabled: Boolean(data.stripe.enabled),
      mode: data.stripe.mode === "test" ? "test" : "live",
      currency: String(data.stripe.currency || "usd").toLowerCase(),
      publishableKey: data.stripe.publishableKey || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "",
      secretKey: decryptSecret(data.stripe.secretKey) || process.env.STRIPE_SECRET_KEY || "",
      webhookSecret: decryptSecret(data.stripe.webhookSecret) || process.env.STRIPE_WEBHOOK_SECRET || "",
    },
    paypal: {
      enabled: Boolean(data.paypal.enabled),
      mode: data.paypal.mode === "sandbox" ? "sandbox" : "live",
      currency: String(data.paypal.currency || "USD").toUpperCase(),
      clientId: data.paypal.clientId || process.env.PAYPAL_CLIENT_ID || "",
      clientSecret: decryptSecret(data.paypal.clientSecret) || process.env.PAYPAL_CLIENT_SECRET || "",
    },
    smtp: {
      enabled: Boolean(data.smtp.enabled),
      host: data.smtp.host || process.env.SMTP_HOST || "",
      port: Number(data.smtp.port || process.env.SMTP_PORT || 587),
      secure: Boolean(data.smtp.secure),
      username: data.smtp.username || process.env.SMTP_USER || "",
      password: decryptSecret(data.smtp.password) || process.env.SMTP_PASS || "",
      fromName: data.smtp.fromName || "HandmadeBestSeller",
      fromEmail: data.smtp.fromEmail || process.env.SMTP_FROM || "contact@handmadebestseller.com",
      adminEmails:
        data.smtp.adminEmails && data.smtp.adminEmails.length > 0
          ? data.smtp.adminEmails
          : process.env.ADMIN_NOTIFY_EMAIL
          ? String(process.env.ADMIN_NOTIFY_EMAIL)
              .split(",")
              .map((s) => s.trim().toLowerCase())
              .filter(Boolean)
          : [],
    },
    telegram: {
      enabled: Boolean(data.telegram.enabled || (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID)),
      botToken: decryptSecret(data.telegram.botToken) || process.env.TELEGRAM_BOT_TOKEN || "",
      chatId: data.telegram.chatId || process.env.TELEGRAM_CHAT_ID || "",
    },
    instagram: {
      enabled: Boolean(data.instagram.enabled),
      autoPostOnCreate: Boolean(data.instagram.autoPostOnCreate),
      businessAccountId: data.instagram.businessAccountId || "",
      accessToken: decryptSecret(data.instagram.accessToken) || "",
      captionTemplate: data.instagram.captionTemplate || DEFAULT_INTEGRATIONS.instagram.captionTemplate,
    },
    pinterest: {
      enabled: Boolean(data.pinterest.enabled),
      autoPostOnCreate: Boolean(data.pinterest.autoPostOnCreate),
      boardId: data.pinterest.boardId || "",
      accessToken: decryptSecret(data.pinterest.accessToken) || "",
      baseUrl: data.pinterest.baseUrl || "https://www.handmadebestseller.com",
    },
    seo: data.seo,
    gmc: data.gmc,
  };
}

// Safe projection for Admin UI (secrets masked, never plaintext!)
export async function getMaskedIntegrationsForAdmin() {
  const { data } = await getIntegrationsRaw();
  const rt = await getRuntimeIntegrations();
  return {
    stripe: {
      enabled: data.stripe.enabled,
      mode: data.stripe.mode,
      currency: data.stripe.currency,
      publishableKey: data.stripe.publishableKey,
      hasSecretKey: Boolean(rt.stripe.secretKey),
      secretKeyMasked: maskSecretValue(decryptSecret(data.stripe.secretKey)),
      secretKeySource: data.stripe.secretKey ? "dashboard" : process.env.STRIPE_SECRET_KEY ? "env" : "none",
      hasWebhookSecret: Boolean(rt.stripe.webhookSecret),
      webhookSecretMasked: maskSecretValue(decryptSecret(data.stripe.webhookSecret)),
    },
    paypal: {
      enabled: data.paypal.enabled,
      mode: data.paypal.mode,
      currency: data.paypal.currency,
      clientId: data.paypal.clientId,
      hasClientSecret: Boolean(rt.paypal.clientSecret),
      clientSecretMasked: maskSecretValue(decryptSecret(data.paypal.clientSecret)),
      clientSecretSource: data.paypal.clientSecret ? "dashboard" : process.env.PAYPAL_CLIENT_SECRET ? "env" : "none",
    },
    smtp: {
      enabled: data.smtp.enabled,
      host: data.smtp.host,
      port: data.smtp.port,
      secure: data.smtp.secure,
      username: data.smtp.username,
      hasPassword: Boolean(rt.smtp.password),
      passwordMasked: maskSecretValue(decryptSecret(data.smtp.password)),
      fromName: data.smtp.fromName,
      fromEmail: data.smtp.fromEmail,
      adminEmails: data.smtp.adminEmails,
    },
    telegram: {
      enabled: data.telegram.enabled,
      hasBotToken: Boolean(rt.telegram.botToken),
      botTokenMasked: maskSecretValue(decryptSecret(data.telegram.botToken)),
      botTokenSource: data.telegram.botToken ? "dashboard" : process.env.TELEGRAM_BOT_TOKEN ? "env" : "none",
      chatId: data.telegram.chatId,
    },
    instagram: {
      enabled: data.instagram.enabled,
      autoPostOnCreate: data.instagram.autoPostOnCreate,
      businessAccountId: data.instagram.businessAccountId,
      hasAccessToken: Boolean(rt.instagram.accessToken),
      accessTokenMasked: maskSecretValue(decryptSecret(data.instagram.accessToken)),
      captionTemplate: data.instagram.captionTemplate,
    },
    pinterest: {
      enabled: data.pinterest.enabled,
      autoPostOnCreate: data.pinterest.autoPostOnCreate,
      boardId: data.pinterest.boardId,
      hasAccessToken: Boolean(rt.pinterest.accessToken),
      accessTokenMasked: maskSecretValue(decryptSecret(data.pinterest.accessToken)),
      baseUrl: data.pinterest.baseUrl,
    },
    seo: data.seo,
    gmc: data.gmc,
  };
}

// Public-safe settings for storefront visitors (ZERO secrets!)
export async function getPublicStoreSettings() {
  const rt = await getRuntimeIntegrations();
  return {
    payments: {
      stripe: {
        enabled: Boolean(rt.stripe.enabled && rt.stripe.secretKey),
        currency: rt.stripe.currency,
        publishableKey: rt.stripe.publishableKey,
      },
      paypal: {
        enabled: Boolean(rt.paypal.enabled && rt.paypal.clientId && rt.paypal.clientSecret),
        mode: rt.paypal.mode,
        currency: rt.paypal.currency,
        clientId: rt.paypal.clientId,
      },
    },
    seo: rt.seo,
    gmc: {
      enabled: Boolean(rt.gmc.enabled),
    },
  };
}

function sanitizeSafeUrl(raw, fallback = "") {
  const s = String(raw || "").trim();
  if (!s) return fallback;
  if (s.startsWith("/") && !s.startsWith("//")) return s.slice(0, 500);
  if (s.startsWith("https://") || s.startsWith("http://")) return s.slice(0, 500);
  return fallback;
}

export async function saveIntegrations(updates = {}) {
  const { data: current, sha } = await getIntegrationsRaw({ force: true });
  const next = mergeIntegrations(current);

  if (updates.stripe && typeof updates.stripe === "object") {
    const u = updates.stripe;
    if (typeof u.enabled === "boolean") next.stripe.enabled = u.enabled;
    if (u.mode === "test" || u.mode === "live") next.stripe.mode = u.mode;
    if (typeof u.currency === "string" && /^[a-zA-Z]{3}$/.test(u.currency.trim())) {
      next.stripe.currency = u.currency.trim().toLowerCase();
    }
    if (typeof u.publishableKey === "string") {
      next.stripe.publishableKey = u.publishableKey.trim().slice(0, 200);
    }
    if (u.clearSecretKey === true) {
      next.stripe.secretKey = "";
    } else if (!isMaskedOrEmpty(u.secretKey)) {
      next.stripe.secretKey = encryptSecret(u.secretKey.trim());
    }
    if (u.clearWebhookSecret === true) {
      next.stripe.webhookSecret = "";
    } else if (!isMaskedOrEmpty(u.webhookSecret)) {
      next.stripe.webhookSecret = encryptSecret(u.webhookSecret.trim());
    }
  }

  if (updates.paypal && typeof updates.paypal === "object") {
    const u = updates.paypal;
    if (typeof u.enabled === "boolean") next.paypal.enabled = u.enabled;
    if (u.mode === "sandbox" || u.mode === "live") next.paypal.mode = u.mode;
    if (typeof u.currency === "string" && /^[a-zA-Z]{3}$/.test(u.currency.trim())) {
      next.paypal.currency = u.currency.trim().toUpperCase();
    }
    if (typeof u.clientId === "string") {
      next.paypal.clientId = u.clientId.trim().slice(0, 300);
    }
    if (u.clearClientSecret === true) {
      next.paypal.clientSecret = "";
    } else if (!isMaskedOrEmpty(u.clientSecret)) {
      next.paypal.clientSecret = encryptSecret(u.clientSecret.trim());
    }
  }

  if (updates.smtp && typeof updates.smtp === "object") {
    const u = updates.smtp;
    if (typeof u.enabled === "boolean") next.smtp.enabled = u.enabled;
    if (typeof u.host === "string") next.smtp.host = u.host.trim().slice(0, 200);
    if (u.port !== undefined) {
      const p = parseInt(u.port, 10);
      if (Number.isFinite(p) && p >= 1 && p <= 65535) next.smtp.port = p;
    }
    if (typeof u.secure === "boolean") next.smtp.secure = u.secure;
    if (typeof u.username === "string") next.smtp.username = u.username.trim().slice(0, 200);
    if (u.clearPassword === true) {
      next.smtp.password = "";
    } else if (!isMaskedOrEmpty(u.password)) {
      next.smtp.password = encryptSecret(u.password);
    }
    if (typeof u.fromName === "string") next.smtp.fromName = u.fromName.trim().slice(0, 120);
    if (typeof u.fromEmail === "string") next.smtp.fromEmail = u.fromEmail.trim().slice(0, 200);
    if (Array.isArray(u.adminEmails)) {
      const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      next.smtp.adminEmails = Array.from(
        new Set(
          u.adminEmails
            .map((e) => String(e || "").trim().toLowerCase())
            .filter((e) => emailRe.test(e))
        )
      ).slice(0, 20);
    }
  }

  if (updates.telegram && typeof updates.telegram === "object") {
    const u = updates.telegram;
    if (typeof u.enabled === "boolean") next.telegram.enabled = u.enabled;
    if (u.clearBotToken === true) {
      next.telegram.botToken = "";
    } else if (!isMaskedOrEmpty(u.botToken)) {
      next.telegram.botToken = encryptSecret(u.botToken.trim());
    }
    if (typeof u.chatId === "string") next.telegram.chatId = u.chatId.trim().slice(0, 100);
  }

  if (updates.instagram && typeof updates.instagram === "object") {
    const u = updates.instagram;
    if (typeof u.enabled === "boolean") next.instagram.enabled = u.enabled;
    if (typeof u.autoPostOnCreate === "boolean") next.instagram.autoPostOnCreate = u.autoPostOnCreate;
    if (typeof u.businessAccountId === "string") {
      next.instagram.businessAccountId = u.businessAccountId.trim().slice(0, 120);
    }
    if (u.clearAccessToken === true) {
      next.instagram.accessToken = "";
    } else if (!isMaskedOrEmpty(u.accessToken)) {
      next.instagram.accessToken = encryptSecret(u.accessToken.trim());
    }
    if (typeof u.captionTemplate === "string") {
      next.instagram.captionTemplate = u.captionTemplate.slice(0, 1000);
    }
  }

  if (updates.pinterest && typeof updates.pinterest === "object") {
    const u = updates.pinterest;
    if (typeof u.enabled === "boolean") next.pinterest.enabled = u.enabled;
    if (typeof u.autoPostOnCreate === "boolean") next.pinterest.autoPostOnCreate = u.autoPostOnCreate;
    if (typeof u.boardId === "string") next.pinterest.boardId = u.boardId.trim().slice(0, 120);
    if (u.clearAccessToken === true) {
      next.pinterest.accessToken = "";
    } else if (!isMaskedOrEmpty(u.accessToken)) {
      next.pinterest.accessToken = encryptSecret(u.accessToken.trim());
    }
    if (typeof u.baseUrl === "string") {
      next.pinterest.baseUrl = sanitizeSafeUrl(u.baseUrl, DEFAULT_INTEGRATIONS.pinterest.baseUrl);
    }
  }

  if (updates.seo && typeof updates.seo === "object") {
    const u = updates.seo;
    if (typeof u.siteTitle === "string") next.seo.siteTitle = u.siteTitle.trim().slice(0, 160);
    if (typeof u.metaDescription === "string") {
      next.seo.metaDescription = u.metaDescription.trim().slice(0, 320);
    }
    if (typeof u.shortTailKeywords === "string") {
      next.seo.shortTailKeywords = u.shortTailKeywords.trim().slice(0, 600);
    }
    if (typeof u.longTailKeywords === "string") {
      next.seo.longTailKeywords = u.longTailKeywords.trim().slice(0, 1200);
    }
    if (typeof u.h1 === "string") next.seo.h1 = u.h1.trim().slice(0, 200);
    if (typeof u.h2 === "string") next.seo.h2 = u.h2.trim().slice(0, 240);
    if (typeof u.h3 === "string") next.seo.h3 = u.h3.trim().slice(0, 240);
    if (typeof u.canonicalBaseUrl === "string") {
      next.seo.canonicalBaseUrl = sanitizeSafeUrl(
        u.canonicalBaseUrl,
        DEFAULT_INTEGRATIONS.seo.canonicalBaseUrl
      ).replace(/\/+$/, "");
    }
    if (typeof u.ogImage === "string") {
      next.seo.ogImage = sanitizeSafeUrl(u.ogImage, "/logo.jpg");
    }
    if (typeof u.aiSummary === "string") next.seo.aiSummary = u.aiSummary.trim().slice(0, 2000);
    if (Array.isArray(u.faqs)) {
      next.seo.faqs = u.faqs
        .map((f) => ({
          q: String(f?.q || "").trim().slice(0, 300),
          a: String(f?.a || "").trim().slice(0, 1000),
        }))
        .filter((f) => f.q && f.a)
        .slice(0, 20);
    }
  }

  if (updates.gmc && typeof updates.gmc === "object") {
    const u = updates.gmc;
    if (typeof u.enabled === "boolean") next.gmc.enabled = u.enabled;
    if (typeof u.defaultBrand === "string") next.gmc.defaultBrand = u.defaultBrand.trim().slice(0, 100);
    if (["new", "refurbished", "used"].includes(u.defaultCondition)) {
      next.gmc.defaultCondition = u.defaultCondition;
    }
    if (typeof u.defaultGoogleCategory === "string") {
      next.gmc.defaultGoogleCategory = u.defaultGoogleCategory.trim().slice(0, 200);
    }
    if (typeof u.currency === "string" && /^[a-zA-Z]{3}$/.test(u.currency.trim())) {
      next.gmc.currency = u.currency.trim().toUpperCase();
    }
    if (typeof u.country === "string" && /^[a-zA-Z]{2}$/.test(u.country.trim())) {
      next.gmc.country = u.country.trim().toUpperCase();
    }
    if (typeof u.includeAllByDefault === "boolean") {
      next.gmc.includeAllByDefault = u.includeAllByDefault;
    }
  }

  const jsonString = JSON.stringify(next, null, 2);

  if (!shouldUseGitHubStorage()) {
    const filePath = path.resolve(process.cwd(), INTEGRATIONS_REL);
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, jsonString, { encoding: "utf8", mode: 0o600 });
    const stat = fs.statSync(filePath);
    cache = { mtimeMs: stat.mtimeMs, fetchedAt: Date.now(), data: next, sha: null };
    return next;
  }

  const token = process.env.GITHUB_TOKEN;
  const putRes = await fetch(
    `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${INTEGRATIONS_REL}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: "Update integrations settings [skip ci]",
        content: Buffer.from(jsonString).toString("base64"),
        sha: sha || undefined,
        branch: BRANCH,
      }),
    }
  );
  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || "Failed to save integrations");
  }
  const putData = await putRes.json().catch(() => ({}));
  cache = { mtimeMs: 0, fetchedAt: Date.now(), data: next, sha: putData?.content?.sha || sha || null };
  return next;
}
