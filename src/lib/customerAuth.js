import jwt from "jsonwebtoken";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const JWT_SECRET =
  process.env.CUSTOMER_JWT_SECRET ||
  process.env.JWT_SECRET ||
  "hbs_customer_secret_key_2026_wholesale";
const CUSTOMERS_FILE = path.resolve(process.cwd(), "backend/customers.json");
const ORDERS_FILE = path.resolve(process.cwd(), "backend/orders.json");
const SUPPORT_FILE = path.resolve(process.cwd(), "backend/support_messages.json");

export const SUPPORT_AGENTS = [
  {
    id: "sarah",
    name: "Sarah",
    role: "Wholesale & Orders Specialist",
    description: "Opening orders, 50% wholesale pricing, and Net 60 / billing help.",
    initials: "SR",
    accent: "#7c3aed",
    availability: "Online · Avg reply < 2h",
  },
  {
    id: "yassir",
    name: "Yassir",
    role: "Shipping & Tracking Specialist",
    description: "DHL / FedEx dispatch from Morocco, tracking updates, and customs.",
    initials: "YS",
    accent: "#0284c7",
    availability: "Online · Avg reply < 2h",
  },
  {
    id: "sufiane",
    name: "Sufiane",
    role: "Custom Orders & Artisan Lead",
    description: "Bespoke sizes, custom colors, bulk inquiries, and Marrakech production.",
    initials: "SF",
    accent: "#3b2314",
    availability: "Online · Avg reply < 3h",
  },
];

function readJson(filePath) {
  try {
    if (!fs.existsSync(filePath)) return [];
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    console.error(`Error reading ${filePath}:`, err);
    return [];
  }
}

function writeJson(filePath, data) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

export function getCustomers() {
  return readJson(CUSTOMERS_FILE);
}

export function saveCustomers(customers) {
  writeJson(CUSTOMERS_FILE, customers);
}

export function getOrders() {
  return readJson(ORDERS_FILE);
}

export function saveOrders(orders) {
  writeJson(ORDERS_FILE, orders);
}

export function getSupportMessages() {
  return readJson(SUPPORT_FILE);
}

export function saveSupportMessages(messages) {
  writeJson(SUPPORT_FILE, messages);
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

export function authenticateCustomer(req) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
    const token = authHeader.split(" ")[1];
    const decoded = verifyCustomerToken(token);
    if (!decoded) return null;
    const customers = getCustomers();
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
    createdAt: customer.createdAt,
    offerExpiresAt: customer.offerExpiresAt,
    savedProducts: Array.isArray(customer.savedProducts) ? customer.savedProducts : [],
    watchlist: Array.isArray(customer.watchlist) ? customer.watchlist : [],
    cart: Array.isArray(customer.cart) ? customer.cart : [],
  };
}
