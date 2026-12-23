// src/pages/api/media/[...slug].js
import fs from "fs";
import path from "path";

const MIME_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
  ".eps": "application/postscript",
};

function applySecurityHeaders(res, ext) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  if (ext === ".svg") {
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'"
    );
  } else if (ext === ".eps") {
    res.setHeader("Content-Disposition", "attachment");
  }
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const slug = req.query.slug;
  if (!Array.isArray(slug) || slug.length === 0) {
    return res.status(400).json({ error: "Invalid media path" });
  }

  // Prevent path traversal
  const safeParts = slug
    .map((part) => path.basename(String(part)))
    .filter((part) => part && part !== "." && part !== "..");
  if (safeParts.length === 0) {
    return res.status(400).json({ error: "Invalid media path" });
  }

  const relPath = safeParts.join("/");
  const ext = path.extname(relPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";

  // 1. Serve from local public/ if available (localhost or post-build)
  const publicRoot = path.resolve(process.cwd(), "public");
  const localPath = path.resolve(publicRoot, ...safeParts);
  if (localPath.startsWith(publicRoot + path.sep) && fs.existsSync(localPath)) {
    const buffer = fs.readFileSync(localPath);
    res.setHeader("Content-Type", contentType);
    applySecurityHeaders(res, ext);
    return res.status(200).send(buffer);
  }

  // 2. Otherwise fetch directly from GitHub repo
  const token = process.env.GITHUB_TOKEN;
  const repoOwner = process.env.GITHUB_REPO_OWNER || "HandHapiness";
  const repoName = process.env.GITHUB_REPO_NAME || "HBS";

  try {
    const ghRes = await fetch(
      `https://api.github.com/repos/${repoOwner}/${repoName}/contents/public/${relPath}?ref=main`,
      {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          Accept: "application/vnd.github.raw+json",
        },
        cache: "no-store",
      }
    );

    if (!ghRes.ok) {
      return res.status(404).json({ error: "Image not found" });
    }

    const arrayBuffer = await ghRes.arrayBuffer();
    res.setHeader("Content-Type", contentType);
    applySecurityHeaders(res, ext);
    return res.status(200).send(Buffer.from(arrayBuffer));
  } catch {
    return res.status(500).json({ error: "Failed to load media" });
  }
}