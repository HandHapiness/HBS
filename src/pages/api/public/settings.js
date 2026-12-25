// src/pages/api/public/settings.js
import { getPublicStoreSettings } from "@/lib/integrationsStore";
import { getContentLive } from "@/pages/api/admin/content";
import { normalizeWholesaleMinOrder } from "@/lib/wholesale";
import { sanitizePreferences } from "@/lib/currency";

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
    const cms = contentWrap?.content || {};
    const rawWholesale = cms.wholesale || {};
    const minOrder = normalizeWholesaleMinOrder(rawWholesale.minOrder, 100);
    const standardMinOrder = normalizeWholesaleMinOrder(rawWholesale.standardMinOrder, minOrder);
    const preferences = sanitizePreferences(cms.preferences);
    const header = {
      logoUrl: cms.header?.logoUrl || "/logo.jpg",
      darkLogoUrl: cms.header?.darkLogoUrl || "",
    };

    // Short CDN/browser cache so Buy Now modal opens instantly without lag
    res.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");
    return res.status(200).json({
      ...settings,
      preferences,
      header,
      wholesale: {
        minOrder,
        standardMinOrder,
        showFaireLink: Boolean(rawWholesale.showFaireLink),
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to load settings" });
  }
}
