// src/pages/api/public/settings.js
import { getPublicStoreSettings } from "@/lib/integrationsStore";
import { getContentLive } from "@/pages/api/admin/content";
import { normalizeWholesaleMinOrder } from "@/lib/wholesale";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const [settings, contentWrap] = await Promise.all([
      getPublicStoreSettings(),
      getContentLive().catch(() => ({ content: null })),
    ]);
    const rawWholesale = contentWrap?.content?.wholesale || {};
    const minOrder = normalizeWholesaleMinOrder(rawWholesale.minOrder, 100);
    const standardMinOrder = normalizeWholesaleMinOrder(rawWholesale.standardMinOrder, minOrder);
    // Short CDN/browser cache so Buy Now modal opens instantly without lag
    res.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");
    return res.status(200).json({
      ...settings,
      wholesale: {
        minOrder,
        standardMinOrder,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to load settings" });
  }
}
