// src/pages/api/llms.txt.js
// Live AI Search Engine summary (ChatGPT, Gemini, Perplexity, Claude) generated from Admin SEO settings.
import { getRuntimeIntegrations } from "@/lib/integrationsStore";
import { getProductsLive } from "@/lib/productsStore";
import { getContentLive } from "@/pages/api/admin/content";
import { sanitizeBranding, replaceBrandText } from "@/lib/branding";

export default async function handler(req, res) {
  const [rt, { products }, contentWrap] = await Promise.all([
    getRuntimeIntegrations(),
    getProductsLive(),
    getContentLive().catch(() => ({ content: null })),
  ]);
  const branding = sanitizeBranding(contentWrap?.content?.header);
  const seo = rt.seo || {};
  const baseUrl = String(seo.canonicalBaseUrl || "https://www.handmadebestseller.com").replace(/\/+$/, "");

  const activeProducts = (Array.isArray(products) ? products : [])
    .filter((p) => p.status !== "draft" && p.title)
    .slice(0, 40);

  const lines = [
    `# ${replaceBrandText(seo.siteTitle || branding.brandCompactName, branding)}`,
    "",
    `> ${replaceBrandText(seo.metaDescription || "Authentic handmade Moroccan leather sandals, woven palm bags, and artisan home decor.", branding)}`,
    "",
    "## Brand Overview",
    replaceBrandText(
      seo.aiSummary ||
        `${branding.brandCompactName} crafts authentic Moroccan leather footwear, raffia bags, and woven home decor in Marrakech.`,
      branding
    ),
    "",
    "## Target Search Topics",
    seo.shortTailKeywords ? `- Core keywords: ${seo.shortTailKeywords}` : "",
    seo.longTailKeywords ? `- Specific queries: ${seo.longTailKeywords}` : "",
    "",
    "## Key Pages",
    `- Storefront: ${baseUrl}/`,
    `- Become a Partner (AI Image Policy, Private-Label Logo, CSV Catalog Feed): ${baseUrl}/become-a-partner`,
    `- Shipping Policy: ${baseUrl}/shipping-policy`,
    `- Return Policy: ${baseUrl}/return-policy`,
    `- Privacy Policy: ${baseUrl}/privacy-policy`,
    `- Google Merchant Center XML Feed: ${baseUrl}/api/feeds/gmc.xml`,
    `- Sitemap: ${baseUrl}/api/sitemap.xml`,
    "",
    "## Featured Handmade Catalog",
    ...activeProducts.map(
      (p) => `- ${p.title} (${p.price || "Price on site"}) — ${p.brand || "Moroccan Craft"}${p.sku ? ` [SKU: ${p.sku}]` : ""}`
    ),
    "",
    "## Frequently Asked Questions",
    ...(Array.isArray(seo.faqs)
      ? seo.faqs.flatMap((f) => [`### ${f.q}`, f.a, ""])
      : []),
  ].filter((l) => l !== "");

  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=1200");
  return res.status(200).send(lines.join("\n"));
}
