// src/pages/api/admin/content.js
import fs from "fs";
import path from "path";
import { authenticateRequest } from "@/lib/adminAuth";
import { DEFAULT_CONFIG, sanitizeGridConfig } from "@/components/grid/gridConfig";
import {
  DEFAULT_LAYOUT,
  sanitizeLayout,
  DEFAULT_BUTTON_COLORS,
  sanitizeButtonColors,
} from "@/lib/layoutConfig";
import { normalizeWholesaleMinOrder } from "@/lib/wholesale";
import { DEFAULT_PREFERENCES, sanitizePreferences } from "@/lib/currency";
import {
  DEFAULT_BRAND_NAME,
  DEFAULT_BRAND_NAME_COMPACT,
  sanitizeBranding,
} from "@/lib/branding";

const CONTENT_FILE = path.resolve(process.cwd(), "backend/content.json");
const REPO_OWNER = process.env.GITHUB_REPO_OWNER || "HandHapiness";
const REPO_NAME = process.env.GITHUB_REPO_NAME || "HBS";
const FILE_PATH = "backend/content.json";
const BRANCH = "main";

const DEFAULT_CONTENT = {
  header: {
    brandFullName: DEFAULT_BRAND_NAME,
    brandCompactName: DEFAULT_BRAND_NAME_COMPACT,
    brandName: "Handmade",
    brandSuffix: "BestSeller",
    tagline: "Est. 2018",
    quoteText: "HANDMADE",
    logoUrl: "/logo.jpg",
    darkLogoUrl: "",
  },
  buttons: {
    buyNow: "Buy Now",
    wholesale: "Wholesale",
    description: "Description",
    gallery: "Gallery",
    contact: "Contact Us",
  },
  collections: [
    { name: "Footwear", brand: "Moroccan Footwear" },
    { name: "Bags & Backpacks", brand: "Moroccan Bags" },
    { name: "Baskets & Decor", brand: "Moroccan Home" },
    { name: "All Products", brand: "all" },
  ],
  grid: { ...DEFAULT_CONFIG },
  layout: { ...DEFAULT_LAYOUT },
  buttonColors: { ...DEFAULT_BUTTON_COLORS },
  preferences: { ...DEFAULT_PREFERENCES },
  footer: {
    copyright: "© 2026 handmadebestseller. All rights reserved.",
    links: [
      { label: "About", url: "#" },
      { label: "Shipping", url: "#" },
      { label: "Returns", url: "#" },
    ],
  },
  stripe: {
    enabled: false,
    currency: "usd",
  },
  wholesale: {
    minOrder: 100,
    standardMinOrder: 100,
    showFaireLink: false,
  },
  customHeadHtml: "",
};

function sanitizeWholesaleConfig(raw) {
  const minOrder = normalizeWholesaleMinOrder(raw?.minOrder, 100);
  const standardMinOrder = normalizeWholesaleMinOrder(raw?.standardMinOrder, minOrder);
  const showFaireLink = Boolean(raw?.showFaireLink);
  return { minOrder, standardMinOrder, showFaireLink };
}

function mergeDefaults(parsed) {
  const mergedHeader = { ...DEFAULT_CONTENT.header, ...(parsed?.header || {}) };
  const safeBranding = sanitizeBranding(mergedHeader);
  return {
    ...DEFAULT_CONTENT,
    ...(parsed || {}),
    header: {
      ...mergedHeader,
      brandFullName: safeBranding.brandFullName,
      brandCompactName: safeBranding.brandCompactName,
      logoUrl: safeBranding.logoUrl,
      darkLogoUrl: safeBranding.darkLogoUrl,
      tagline: safeBranding.tagline,
    },
    buttons: { ...DEFAULT_CONTENT.buttons, ...(parsed?.buttons || {}) },
    grid: sanitizeGridConfig(parsed?.grid, DEFAULT_CONTENT.grid),
    layout: sanitizeLayout(parsed?.layout),
    buttonColors: sanitizeButtonColors(parsed?.buttonColors),
    preferences: sanitizePreferences(parsed?.preferences),
    footer: { ...DEFAULT_CONTENT.footer, ...(parsed?.footer || {}) },
    stripe: { ...DEFAULT_CONTENT.stripe, ...(parsed?.stripe || {}) },
    wholesale: sanitizeWholesaleConfig(parsed?.wholesale),
    collections: Array.isArray(parsed?.collections) ? parsed.collections : DEFAULT_CONTENT.collections,
    customHeadHtml:
      typeof parsed?.customHeadHtml === "string"
        ? parsed.customHeadHtml
        : DEFAULT_CONTENT.customHeadHtml,
  };
}

const isGitHubStorageEnabled = () => Boolean(process.env.VERCEL && process.env.GITHUB_TOKEN);

let contentCache = null;

function readLocalContentSync() {
  if (!fs.existsSync(CONTENT_FILE)) {
    return { content: DEFAULT_CONTENT, sha: null, mtimeMs: 0 };
  }
  const stat = fs.statSync(CONTENT_FILE);
  if (contentCache && !isGitHubStorageEnabled() && contentCache.mtimeMs === stat.mtimeMs) {
    return contentCache;
  }
  const parsed = JSON.parse(fs.readFileSync(CONTENT_FILE, "utf8"));
  const result = { content: mergeDefaults(parsed), sha: null, mtimeMs: stat.mtimeMs };
  contentCache = result;
  return result;
}

export async function getContentLive() {
  if (!isGitHubStorageEnabled()) {
    return readLocalContentSync();
  }

  if (contentCache && Date.now() - contentCache.fetchedAt < 5000) {
    return contentCache;
  }

  const token = process.env.GITHUB_TOKEN;
  const res = await fetch(
    `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}?ref=${BRANCH}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github.v3+json",
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    if (fs.existsSync(CONTENT_FILE)) {
      return readLocalContentSync();
    }
    return { content: DEFAULT_CONTENT, sha: null };
  }

  const data = await res.json();
  const decoded = Buffer.from(data.content, "base64").toString("utf8");
  const result = {
    content: mergeDefaults(JSON.parse(decoded)),
    sha: data.sha || null,
    fetchedAt: Date.now(),
  };
  contentCache = result;
  return result;
}

async function saveContentLive(newContent, knownSha = null) {
  const jsonString = JSON.stringify(newContent, null, 2);

  if (!isGitHubStorageEnabled()) {
    fs.writeFileSync(CONTENT_FILE, jsonString, "utf8");
    const stat = fs.existsSync(CONTENT_FILE) ? fs.statSync(CONTENT_FILE) : { mtimeMs: Date.now() };
    contentCache = { content: newContent, sha: null, mtimeMs: stat.mtimeMs };
    return;
  }

  const token = process.env.GITHUB_TOKEN;
  let sha = knownSha;
  if (!sha) {
    const getRes = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}?ref=${BRANCH}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github.v3+json",
        },
        cache: "no-store",
      }
    );
    if (getRes.ok) {
      const data = await getRes.json();
      sha = data.sha;
    }
  }

  const putRes = await fetch(
    `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: "Update CMS content [skip ci]",
        content: Buffer.from(jsonString).toString("base64"),
        sha: sha || undefined,
        branch: BRANCH,
      }),
    }
  );

  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || "Failed to commit content.json to GitHub");
  }

  const putData = await putRes.json().catch(() => ({}));
  contentCache = {
    content: newContent,
    sha: putData?.content?.sha || sha || null,
    fetchedAt: Date.now(),
  };
}

export default async function handler(req, res) {
  const { method } = req;

  if (method === "GET") {
    try {
      const { content } = await getContentLive();
      res.setHeader("Cache-Control", "no-store, max-age=0");
      return res.status(200).json(content);
    } catch {
      return res.status(200).json(DEFAULT_CONTENT);
    }
  }

  if (method === "PUT") {
    const decoded = authenticateRequest(req);
    if (!decoded) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    try {
      const newContent = req.body;
      if (!newContent || typeof newContent !== "object") {
        return res.status(400).json({ error: "Invalid content body" });
      }

      contentCache = null;
      const { sha } = await getContentLive();
      const merged = mergeDefaults(newContent);
      await saveContentLive(merged, sha);
      return res.status(200).json({ success: true, content: merged });
    } catch (err) {
      console.error("Error saving content:", err);
      return res.status(500).json({ error: "Failed to save content: " + err.message });
    }
  }

  res.setHeader("Allow", ["GET", "PUT"]);
  return res.status(405).json({ error: `Method ${method} Not Allowed` });
}