// src/lib/branding.js
// Single source of truth for dynamic store branding (spaced name, compact name, and light/dark logos).

export const DEFAULT_BRAND_NAME = "Handmade Best Seller";
export const DEFAULT_BRAND_NAME_COMPACT = "HandmadeBestSeller";
export const DEFAULT_LOGO_URL = "/logo.jpg";

/**
 * Safely normalizes branding fields from CMS `content.header`.
 * Preserves backward compatibility with legacy `brandName` / `brandSuffix` keys.
 */
export function sanitizeBranding(header) {
  const src = header && typeof header === "object" ? header : {};

  const rawFull =
    typeof src.brandFullName === "string" ? src.brandFullName.trim() : "";
  const rawCompact =
    typeof src.brandCompactName === "string" ? src.brandCompactName.trim() : "";

  const brandFullName = rawFull || DEFAULT_BRAND_NAME;
  const brandCompactName = rawCompact || DEFAULT_BRAND_NAME_COMPACT;

  const rawLogo = typeof src.logoUrl === "string" ? src.logoUrl.trim() : "";
  const rawDarkLogo =
    typeof src.darkLogoUrl === "string" ? src.darkLogoUrl.trim() : "";

  return {
    brandFullName,
    brandCompactName,
    logoUrl: rawLogo || DEFAULT_LOGO_URL,
    darkLogoUrl: rawDarkLogo,
    tagline:
      typeof src.tagline === "string" && src.tagline.trim()
        ? src.tagline.trim()
        : "Est. 2018",
  };
}

/**
 * Splits a compact CamelCase brand name into [primary, secondary] for styled header wordmarks
 * (e.g. "HandmadeBestSeller" -> ["Handmade", "BestSeller"], "AtlasCraft" -> ["Atlas", "Craft"]).
 */
export function splitCompactBrand(compactName) {
  const clean = String(compactName || DEFAULT_BRAND_NAME_COMPACT).trim();
  const match = clean.match(/^([A-Z][a-z0-9]+)([A-Z].*)$/);
  if (match) {
    return [match[1], match[2]];
  }
  return [clean, ""];
}

/**
 * Replaces display occurrences of the default brand name ("Handmade Best Seller",
 * "HandmadeBestSeller", uppercase/lowercase variants) inside plain text strings
 * WITHOUT modifying URLs, domain names, or email addresses.
 */
export function replaceBrandText(input, branding) {
  if (typeof input !== "string" || !input) return input;
  const { brandFullName, brandCompactName } = sanitizeBranding(branding);

  // Protect URLs, domains (.com), emails (@), and social handles from accidental replacement
  const tokens = [];
  const protectedText = input.replace(
    /https?:\/\/[^\s"'<>]+|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|@[a-zA-Z0-9._]+/g,
    (match) => {
      const idx = tokens.push(match) - 1;
      return `\u0000${idx}\u0000`;
    }
  );

  let out = protectedText;
  // Spaced variants -> brandFullName
  out = out.replace(/HANDMADE\s+BEST\s+SELLER/g, brandFullName.toUpperCase());
  out = out.replace(/Handmade\s+Best\s+Seller/gi, brandFullName);
  // Compact variants -> brandCompactName
  out = out.replace(/HANDMADEBESTSELLER/g, brandCompactName.toUpperCase());
  out = out.replace(/handmadebestseller/gi, (m) => {
    if (m === m.toUpperCase()) return brandCompactName.toUpperCase();
    return brandCompactName;
  });

  // Restore protected URLs/emails/handles verbatim
  return out.replace(/\u0000(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] || "");
}
