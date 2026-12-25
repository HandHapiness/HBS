import Head from "next/head";
import Link from "next/link";
import dynamic from "next/dynamic";
import { getContentLive } from "@/pages/api/admin/content";
import { getPublicStoreSettings } from "@/lib/integrationsStore";
import { isPreviewHostname, renderCustomHeadTags } from "@/components/CustomHeadInjector";
import { sanitizeBranding, replaceBrandText } from "@/lib/branding";

// Dynamic import to avoid SSR issues with R3F
const ShoeGrid = dynamic(() => import("@/components/grid/ShoeGrid"), {
  ssr: false,
});

function buildSafeAbsUrl(base, target, fallback) {
  const cleanBase = String(base || "https://www.handmadebestseller.com").replace(/\/+$/, "");
  const t = String(target || fallback || "/logo.jpg").trim();
  if (t.startsWith("https://") || t.startsWith("http://")) return t;
  if (t.startsWith("/")) return `${cleanBase}${t}`;
  return `${cleanBase}/${t}`;
}

export async function getServerSideProps(ctx) {
  const host = String(ctx?.req?.headers?.host || "");
  const isPreviewHost = isPreviewHostname(host);
  try {
    const [{ content }, storeSettings] = await Promise.all([
      getContentLive(),
      getPublicStoreSettings(),
    ]);
    return {
      props: {
        initialContent: content || null,
        seoSettings: storeSettings?.seo || null,
        isPreviewHost,
      },
    };
  } catch {
    return {
      props: {
        initialContent: null,
        seoSettings: null,
        isPreviewHost,
      },
    };
  }
}

export default function HomePage({
  initialContent = null,
  seoSettings = null,
  isPreviewHost = false,
}) {
  const customHeadHtml = initialContent?.customHeadHtml || "";
  const branding = sanitizeBranding(initialContent?.header);
  const seo = seoSettings || {};
  const title = replaceBrandText(
    seo.siteTitle || `${branding.brandCompactName} – Moroccan Leather Sandals, Bags & Decor`,
    branding
  );
  const description = replaceBrandText(
    seo.metaDescription ||
      `Explore ${branding.brandCompactName}'s collection of handmade Moroccan leather sandals, palm leaf bags, and traditional home decor.`,
    branding
  );
  const keywords = [seo.shortTailKeywords, seo.longTailKeywords]
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .join(", ");
  const canonicalBase = String(
    seo.canonicalBaseUrl || "https://www.handmadebestseller.com"
  ).replace(/\/+$/, "");
  const ogImageUrl = buildSafeAbsUrl(canonicalBase, seo.ogImage, branding.logoUrl || "/logo.jpg");

  const h1Text = replaceBrandText(
    seo.h1 || "Handmade Moroccan Leather Sandals, Bags & Artisan Decor",
    branding
  );
  const h2Text = replaceBrandText(
    seo.h2 || "Ethically Crafted in Marrakech — Retail & 50% Off Wholesale",
    branding
  );
  const h3Text = replaceBrandText(
    seo.h3 || "Direct Worldwide Shipping via DHL & FedEx with Custom Branding Options",
    branding
  );
  const aiSummary = replaceBrandText(seo.aiSummary || description, branding);
  const faqs = Array.isArray(seo.faqs) ? seo.faqs.filter((f) => f?.q && f?.a) : [];

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: branding.brandCompactName,
      url: canonicalBase,
      logo: ogImageUrl,
      description: aiSummary,
      foundingDate: "2018",
      sameAs: [],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: branding.brandCompactName,
      url: canonicalBase,
      description,
    },
  ];

  if (faqs.length > 0) {
    structuredData.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.a,
        },
      })),
    });
  }

  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        {keywords && <meta name="keywords" content={keywords} />}
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <link rel="canonical" href={`${canonicalBase}/`} />
        <link rel="icon" type="image/png" href="/favicon.png" />

        {/* OpenGraph */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content={branding.brandCompactName} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={`${canonicalBase}/`} />
        <meta property="og:image" content={ogImageUrl} />

        {/* Twitter / X Cards */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={ogImageUrl} />

        {/* Safe JSON-LD for Google & AI Search Engines */}
        {structuredData.map((schema, i) => (
          <script
            key={i}
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
            }}
          />
        ))}

        {renderCustomHeadTags(customHeadHtml, { skipScripts: isPreviewHost })}
      </Head>

      {/* Semantic H1/H2/H3 & AI summary kept accessible to crawlers without covering the 3D storefront */}
      <section
        aria-label={`${branding.brandCompactName} Overview`}
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          padding: 0,
          margin: "-1px",
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      >
        <h1>{h1Text}</h1>
        <h2>{h2Text}</h2>
        <h3>{h3Text}</h3>
        <p>{aiSummary}</p>
        {keywords && <p>Keywords: {keywords}</p>}
        <Link href="/become-a-partner">Become a Partner &amp; Wholesale CSV Feed</Link>
        <Link href="/shipping-policy">Shipping Policy</Link>
        <Link href="/return-policy">Return Policy</Link>
        <Link href="/privacy-policy">Privacy Policy</Link>
      </section>

      <ShoeGrid initialContent={initialContent} />
    </>
  );
}
