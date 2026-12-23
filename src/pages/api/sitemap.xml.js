// src/pages/api/sitemap.xml.js
import { getRuntimeIntegrations } from "@/lib/integrationsStore";

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export default async function handler(req, res) {
  const rt = await getRuntimeIntegrations();
  const baseUrl = String(rt.seo?.canonicalBaseUrl || "https://www.handmadebestseller.com").replace(/\/+$/, "");
  const today = new Date().toISOString().split("T")[0];

  const routes = [
    { path: "/", priority: "1.0", changefreq: "daily" },
    { path: "/reviews", priority: "0.8", changefreq: "weekly" },
    { path: "/faq", priority: "0.8", changefreq: "weekly" },
    { path: "/become-a-partner", priority: "0.8", changefreq: "weekly" },
    { path: "/shipping-policy", priority: "0.6", changefreq: "monthly" },
    { path: "/return-policy", priority: "0.6", changefreq: "monthly" },
    { path: "/privacy-policy", priority: "0.5", changefreq: "monthly" },
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (r) => `  <url>
    <loc>${escapeXml(`${baseUrl}${r.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>`;

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=7200");
  return res.status(200).send(xml);
}
