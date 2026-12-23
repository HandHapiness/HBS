// src/lib/reviewsStore.js
// Server-only persistence for customer reviews (backend/reviews.json) + GitHub sync on Vercel.
import fs from "fs";
import path from "path";
import { VISIBLE_REVIEWS_LIMIT, getReviewBucket } from "./reviewsHelpers";
export { VISIBLE_REVIEWS_LIMIT, getReviewBucket };

const REVIEWS_FILE = path.resolve(process.cwd(), "backend/reviews.json");
const REPO_OWNER = process.env.GITHUB_REPO_OWNER || "HandHapiness";
const REPO_NAME = process.env.GITHUB_REPO_NAME || "HBS";
const FILE_PATH = "backend/reviews.json";
const BRANCH = "main";

const shouldUseGitHubStorage = () => Boolean(process.env.VERCEL && process.env.GITHUB_TOKEN);

export function maskReviewerName(rawName) {
  const clean = String(rawName || "Guest").trim().replace(/\s+/g, " ");
  if (!clean) return "Cu***er";
  const compact = clean.replace(/\s+/g, "");
  if (compact.length <= 2) return `${compact[0]}*`;
  if (compact.length === 3) return `${compact[0]}*${compact[2]}`;
  if (compact.length === 4) return `${compact.slice(0, 2)}**`;
  if (compact.length === 5) return `${compact.slice(0, 2)}**${compact.slice(-1)}`;
  const firstTwo = clean.slice(0, 2);
  const lastTwo = clean.slice(-2);
  return `${firstTwo}***${lastTwo}`;
}

export function clampStar(val, fallback = 5) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(5, Math.max(1, Math.round(n)));
}

export function computeOverallRating(communication, shipping, quality) {
  const c = clampStar(communication);
  const s = clampStar(shipping);
  const q = clampStar(quality);
  return Math.round(((c + s + q) / 3) * 10) / 10;
}

export const HISTORICAL_REVIEWS_BASE = 150;
const HISTORICAL_DISTRIBUTION = {
  five: 129,
  four: 14,
  three: 5,
  underThree: 2,
};

export function computeReviewStats(reviews = []) {
  const approved = (Array.isArray(reviews) ? reviews : []).filter(
    (r) => r && r.status === "approved"
  );
  const liveCount = approved.length;
  if (liveCount === 0) {
    return {
      total: HISTORICAL_REVIEWS_BASE,
      liveTotal: 0,
      visibleCount: 0,
      archivedCount: HISTORICAL_REVIEWS_BASE,
      average: 4.8,
      communicationAvg: 5.0,
      shippingAvg: 4.4,
      qualityAvg: 5.0,
      distribution: { ...HISTORICAL_DISTRIBUTION },
    };
  }

  let overallSum = 0;
  let commSum = 0;
  let shipSum = 0;
  let qualSum = 0;
  let five = 0;
  let four = 0;
  let three = 0;
  let underThree = 0;

  for (const r of approved) {
    const c = clampStar(r.communication);
    const s = clampStar(r.shipping);
    const q = clampStar(r.quality);
    const exactOverall = (c + s + q) / 3;
    overallSum += exactOverall;
    commSum += c;
    shipSum += s;
    qualSum += q;

    const bucket = getReviewBucket(exactOverall);
    if (bucket >= 5) five++;
    else if (bucket === 4) four++;
    else if (bucket === 3) three++;
    else underThree++;
  }

  const round1 = (n) => Math.round((n / liveCount) * 10) / 10;

  return {
    total: HISTORICAL_REVIEWS_BASE + liveCount,
    liveTotal: liveCount,
    visibleCount: Math.min(VISIBLE_REVIEWS_LIMIT, liveCount),
    archivedCount: HISTORICAL_REVIEWS_BASE + Math.max(0, liveCount - VISIBLE_REVIEWS_LIMIT),
    average: round1(overallSum),
    communicationAvg: round1(commSum),
    shippingAvg: round1(shipSum),
    qualityAvg: round1(qualSum),
    distribution: {
      five: HISTORICAL_DISTRIBUTION.five + five,
      four: HISTORICAL_DISTRIBUTION.four + four,
      three: HISTORICAL_DISTRIBUTION.three + three,
      underThree: HISTORICAL_DISTRIBUTION.underThree + underThree,
    },
  };
}

export function sanitizeReviewForPublic(r) {
  if (!r) return null;
  const communication = clampStar(r.communication);
  const shipping = clampStar(r.shipping);
  const quality = clampStar(r.quality);
  return {
    id: String(r.id || ""),
    displayName: maskReviewerName(r.name),
    location: String(r.location || "").trim().slice(0, 60),
    communication,
    shipping,
    quality,
    overall: computeOverallRating(communication, shipping, quality),
    comment: String(r.comment || "").trim(),
    productId: r.productId ? String(r.productId) : "",
    productTitle: r.productTitle ? String(r.productTitle) : "",
    productImage: r.productImage ? String(r.productImage) : "",
    verified: Boolean(r.verified),
    adminReply: r.adminReply ? String(r.adminReply).trim() : "",
    createdAt: r.createdAt || new Date().toISOString(),
  };
}

export async function getReviewsLive() {
  if (!shouldUseGitHubStorage()) {
    if (!fs.existsSync(REVIEWS_FILE)) return { reviews: [], sha: null };
    try {
      const raw = fs.readFileSync(REVIEWS_FILE, "utf8");
      const parsed = JSON.parse(raw);
      return { reviews: Array.isArray(parsed) ? parsed : [], sha: null };
    } catch {
      return { reviews: [], sha: null };
    }
  }

  const token = process.env.GITHUB_TOKEN;
  try {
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
    if (res.status === 404) {
      if (fs.existsSync(REVIEWS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(REVIEWS_FILE, "utf8"));
        return { reviews: Array.isArray(parsed) ? parsed : [], sha: null };
      }
      return { reviews: [], sha: null };
    }
    if (!res.ok) throw new Error(`GitHub reviews read failed (${res.status})`);
    const data = await res.json();
    const contentStr = Buffer.from(data.content || "", "base64").toString("utf8");
    const parsed = JSON.parse(contentStr || "[]");
    return { reviews: Array.isArray(parsed) ? parsed : [], sha: data.sha || null };
  } catch (err) {
    console.error("Reviews read error:", err?.message || err);
    if (fs.existsSync(REVIEWS_FILE)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(REVIEWS_FILE, "utf8"));
        return { reviews: Array.isArray(parsed) ? parsed : [], sha: null };
      } catch {}
    }
    return { reviews: [], sha: null };
  }
}

export async function saveReviewsLive(
  reviews,
  commitMessage = "Update customer reviews [skip ci]",
  knownSha = null
) {
  const jsonString = JSON.stringify(Array.isArray(reviews) ? reviews : [], null, 2);

  if (!shouldUseGitHubStorage()) {
    const dir = path.dirname(REVIEWS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(REVIEWS_FILE, jsonString, "utf8");
    return;
  }

  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is missing");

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
        message: commitMessage,
        content: Buffer.from(jsonString).toString("base64"),
        sha: sha || undefined,
        branch: BRANCH,
      }),
    }
  );

  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || "Failed to save reviews");
  }
}
