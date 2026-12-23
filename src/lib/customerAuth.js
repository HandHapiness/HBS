// src/lib/customerAuth.js
import jwt from "jsonwebtoken";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const JWT_SECRET =
  process.env.CUSTOMER_JWT_SECRET ||
  process.env.JWT_SECRET ||
  "hbs_customer_secret_key_2026_wholesale";

const REPO_OWNER = process.env.GITHUB_REPO_OWNER || "HandHapiness";
const REPO_NAME = process.env.GITHUB_REPO_NAME || "HBS";
const BRANCH = "main";

const CUSTOMERS_REL = "backend/customers.json";
const ORDERS_REL = "backend/orders.json";
const SUPPORT_REL = "backend/support_messages.json";
const AGENTS_REL = "backend/agents.json";

const useGitHubStorage = () => Boolean(process.env.VERCEL && process.env.GITHUB_TOKEN);

export const DEFAULT_SUPPORT_AGENTS = [
  {
    id: "sarah",
    name: "Sarah",
    role: "Wholesale & Orders Specialist",
    description: "Opening orders, 50% wholesale pricing, and Net 60 / billing help.",
    initials: "SR",
    accent: "#7c3aed",
    availability: "Online · Avg reply < 2h",
    whatsappNumber: "",
    whatsappApiKey: "",
  },
  {
    id: "yassir",
    name: "Yassir",
    role: "Shipping & Tracking Specialist",
    description: "DHL / FedEx dispatch from Morocco, tracking updates, and customs.",
    initials: "YS",
    accent: "#0284c7",
    availability: "Online · Avg reply < 2h",
    whatsappNumber: "",
    whatsappApiKey: "",
  },
  {
    id: "sufiane",
    name: "Sufiane",
    role: "Custom Orders & Artisan Lead",
    description: "Bespoke sizes, custom colors, bulk inquiries, and Marrakech production.",
    initials: "SF",
    accent: "#3b2314",
    availability: "Online · Avg reply < 3h",
    whatsappNumber: "+212708040530",
    whatsappApiKey: "",
  },
];

export const SUPPORT_AGENTS = DEFAULT_SUPPORT_AGENTS;

function readLocalJson(relPath, fallback = []) {
  try {
    const filePath = path.resolve(process.cwd(), relPath);
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    console.error(`Error reading ${relPath}:`, err);
    return fallback;
  }
}

async function readJsonLive(relPath, fallback = []) {
  if (!useGitHubStorage()) {
    return { data: readLocalJson(relPath, fallback), sha: null };
  }

  const token = process.env.GITHUB_TOKEN;
  try {
    const res = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${relPath}?ref=${BRANCH}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github.v3+json",
        },
        cache: "no-store",
      }
    );

    if (res.status === 404) {
      return { data: readLocalJson(relPath, fallback), sha: null };
    }
    if (!res.ok) {
      throw new Error(`GitHub read failed (${res.status}) for ${relPath}`);
    }

    const json = await res.json();
    let contentStr = "";

    if (json.content) {
      contentStr = Buffer.from(json.content, "base64").toString("utf8");
    } else if (json.sha) {
      const blobRes = await fetch(
        `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/git/blobs/${json.sha}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github.v3+json",
          },
          cache: "no-store",
        }
      );
      if (!blobRes.ok) throw new Error("Failed to read GitHub blob");
      const blob = await blobRes.json();
      contentStr = Buffer.from(blob.content, "base64").toString("utf8");
    }

    return {
      data: contentStr ? JSON.parse(contentStr) : fallback,
      sha: json.sha || null,
    };
  } catch (err) {
    console.error(`GitHub read error for ${relPath}:`, err);
    return { data: readLocalJson(relPath, fallback), sha: null };
  }
}

async function writeJsonLive(relPath, data, commitMessage = `Update ${relPath} [skip ci]`) {
  const jsonString = JSON.stringify(data, null, 2);

  if (!useGitHubStorage()) {
    const filePath = path.resolve(process.cwd(), relPath);
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, jsonString, "utf8");
    return;
  }

  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is missing");

  // Always fetch latest SHA before writing to avoid conflicts
  let sha;
  const getRes = await fetch(
    `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${relPath}?ref=${BRANCH}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github.v3+json",
      },
      cache: "no-store",
    }
  );
  if (getRes.ok) {
    const existing = await getRes.json();
    sha = existing.sha;
  }

  const putRes = await fetch(
    `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${relPath}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: commitMessage,
        content: Buffer.from(jsonString).toString("base64"),
        sha: sha || undefined,
        branch: BRANCH,
      }),
    }
  );

  if (!putRes.ok) {
    const putErr = await putRes.json().catch(() => ({}));
    throw new Error(putErr.message || `Failed to save ${relPath} to GitHub`);
  }
}

export async function getCustomers() {
  const { data } = await readJsonLive(CUSTOMERS_REL, []);
  return Array.isArray(data) ? data : [];
}

export async function saveCustomers(customers) {
  await writeJsonLive(CUSTOMERS_REL, customers, "Update customers [skip ci]");
}

export async function getOrders() {
  const { data } = await readJsonLive(ORDERS_REL, []);
  return Array.isArray(data) ? data : [];
}

export async function saveOrders(orders) {
  await writeJsonLive(ORDERS_REL, orders, "Update orders [skip ci]");
}

export async function getSupportMessages() {
  const { data } = await readJsonLive(SUPPORT_REL, []);
  return Array.isArray(data) ? data : [];
}

export async function saveSupportMessages(messages) {
  await writeJsonLive(SUPPORT_REL, messages, "Update support messages [skip ci]");
}

export async function getAgentsConfig() {
  const { data: stored } = await readJsonLive(AGENTS_REL, []);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  return DEFAULT_SUPPORT_AGENTS;
}

export async function saveAgentsConfig(agents) {
  await writeJsonLive(AGENTS_REL, agents, "Update agents config [skip ci]");
}

export function buildWhatsAppUrl(phoneNumber, text) {
  const digits = String(phoneNumber || "").replace(/[^0-9]/g, "");
  if (!digits) return null;
  const encoded = encodeURIComponent(text || "");
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
}

export function generateSalt() {
  return crypto.randomBytes(16).toString("hex");
}

export function signCustomerToken(customer) {
  return jwt.sign(
    {
      customerId: customer.id,
      email: customer.email,
      type: "customer",
    },
    JWT_SECRET,
    { expiresIn: "30d" }
  );
}

export function verifyCustomerToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (!decoded || decoded.type !== "customer") return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function authenticateCustomer(req) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
    const token = authHeader.split(" ")[1];
    const decoded = verifyCustomerToken(token);
    if (!decoded) return null;
    const customers = await getCustomers();
    return customers.find((c) => c.id === decoded.customerId) || null;
  } catch {
    return null;
  }
}

export function sanitizeCustomer(customer) {
  if (!customer) return null;
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    businessName: customer.businessName || "",
    phone: customer.phone || "",
    shippingAddress: customer.shippingAddress || "",
    createdAt: customer.createdAt,
    offerExpiresAt: customer.offerExpiresAt,
    savedProducts: Array.isArray(customer.savedProducts) ? customer.savedProducts : [],
    watchlist: Array.isArray(customer.watchlist) ? customer.watchlist : [],
    cart: Array.isArray(customer.cart) ? customer.cart : [],
  };
}