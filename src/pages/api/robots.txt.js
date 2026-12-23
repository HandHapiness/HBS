// src/pages/api/robots.txt.js
import { getRuntimeIntegrations } from "@/lib/integrationsStore";

export default async function handler(req, res) {
  const rt = await getRuntimeIntegrations();
  const baseUrl = String(rt.seo?.canonicalBaseUrl || "https://www.handmadebestseller.com").replace(/\/+$/, "");

  const txt = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/admin/
Disallow: /api/customer/

User-agent: GPTBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

Sitemap: ${baseUrl}/api/sitemap.xml
`;

  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600");
  return res.status(200).send(txt);
}
