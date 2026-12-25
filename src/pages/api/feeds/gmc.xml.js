// src/pages/api/feeds/gmc.xml.js
// Live Google Merchant Center (GMC) product feed honoring per-product gmcEnabled toggles.
import { getRuntimeIntegrations } from "@/lib/integrationsStore";
import { getProductsLive } from "@/lib/productsStore";
import { getContentLive } from "@/pages/api/admin/content";
import { sanitizeBranding, replaceBrandText } from "@/lib/branding";

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function parsePriceValue(raw) {
  const num = parseFloat(String(raw || "").replace(/[^0-9.,-]/g, "").replace(",", "."));
  return Number.isFinite(num) && num > 0 ? num.toFixed(2) : null;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).send("Method not allowed");
  }

  try {
    const [rt, { products }, contentWrap] = await Promise.all([
      getRuntimeIntegrations(),
      getProductsLive(),
      getContentLive().catch(() => ({ content: null })),
    ]);

    const branding = sanitizeBranding(contentWrap?.content?.header);
    const gmc = rt.gmc || {};
    const seo = rt.seo || {};
    const baseUrl = String(seo.canonicalBaseUrl || "https://www.handmadebestseller.com").replace(/\/+$/, "");
    const currency = String(gmc.currency || "USD").toUpperCase();

    const items = (gmc.enabled === false ? [] : (Array.isArray(products) ? products : []))
      .filter((p) => {
        if (p.status === "draft") return false;
        if (p.gmcEnabled !== true) return false;
        return Boolean(p.title && parsePriceValue(p.price) && p.image_url);
      })
      .map((p, idx) => {
        const id = p.sku || p.id || `hbs-${idx + 1}`;
        const price = `${parsePriceValue(p.price)} ${currency}`;
        const image = String(p.image_url).startsWith("http")
          ? p.image_url
          : `${baseUrl}${String(p.image_url).startsWith("/") ? "" : "/"}${p.image_url}`;
        const link = p.product_url && String(p.product_url).startsWith("http")
          ? p.product_url
          : `${baseUrl}/?product=${encodeURIComponent(id)}`;
        const desc = String(p.description || `${p.title} — Handcrafted in Marrakech, Morocco.`).slice(0, 4900);
        const additionalImgs = Array.isArray(p.gallery)
          ? p.gallery
              .filter((u) => u && u !== p.image_url)
              .slice(0, 10)
              .map((u) =>
                String(u).startsWith("http")
                  ? u
                  : `${baseUrl}${String(u).startsWith("/") ? "" : "/"}${u}`
              )
          : [];

        return `    <item>
      <g:id>${escapeXml(id)}</g:id>
      <g:title>${escapeXml(String(p.title).slice(0, 150))}</g:title>
      <g:description>${escapeXml(desc)}</g:description>
      <g:link>${escapeXml(link)}</g:link>
      <g:image_link>${escapeXml(image)}</g:image_link>
${additionalImgs.map((u) => `      <g:additional_image_link>${escapeXml(u)}</g:additional_image_link>`).join("\n")}
      <g:availability>in_stock</g:availability>
      <g:price>${escapeXml(price)}</g:price>
      <g:brand>${escapeXml(replaceBrandText(gmc.defaultBrand || p.brand || branding.brandCompactName, branding))}</g:brand>
      <g:condition>${escapeXml(gmc.defaultCondition || "new")}</g:condition>
      <g:google_product_category>${escapeXml(gmc.defaultGoogleCategory || "Apparel & Accessories > Shoes")}</g:google_product_category>
    </item>`;
      })
      .join("\n");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>${escapeXml(replaceBrandText(seo.siteTitle || branding.brandCompactName, branding))}</title>
    <link>${escapeXml(baseUrl)}</link>
    <description>${escapeXml(replaceBrandText(seo.metaDescription || "Handmade Moroccan leather sandals, bags, and decor", branding))}</description>
${items}
  </channel>
</rss>`;

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, max-age=0");
    return res.status(200).send(xml);
  } catch (err) {
    console.error("GMC feed error:", err);
    return res.status(500).send("Failed to generate GMC feed");
  }
}
