// src/pages/api/public/settings.js
import { getPublicStoreSettings } from "@/lib/integrationsStore";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const settings = await getPublicStoreSettings();
    // Short CDN/browser cache so Buy Now modal opens instantly without lag
    res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=60");
    return res.status(200).json(settings);
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to load settings" });
  }
}
