// src/lib/socialPoster.js
// Server-side Instagram Graph API & Pinterest v5 API auto-posting helpers.
import { getRuntimeIntegrations } from "./integrationsStore";

function resolvePublicImageUrl(imageUrl, baseUrl) {
  const clean = String(imageUrl || "").trim();
  if (!clean) return "";
  if (clean.startsWith("https://")) return clean;
  if (clean.startsWith("http://")) return clean.replace(/^http:\/\//i, "https://");
  const root = String(baseUrl || "https://www.handmadebestseller.com").replace(/\/+$/, "");
  return `${root}${clean.startsWith("/") ? "" : "/"}${clean}`;
}

function buildCaption(template, product, baseUrl) {
  const tpl =
    template ||
    "{{title}} — {{price}}\nHandcrafted in Marrakech, Morocco.\n{{url}}";
  const url = String(product.product_url || baseUrl || "https://www.handmadebestseller.com");
  return tpl
    .replace(/\{\{title\}\}/g, String(product.title || ""))
    .replace(/\{\{price\}\}/g, String(product.price || ""))
    .replace(/\{\{sku\}\}/g, String(product.sku || ""))
    .replace(/\{\{brand\}\}/g, String(product.brand || "HandmadeBestSeller"))
    .replace(/\{\{url\}\}/g, url)
    .slice(0, 2000);
}

export async function postProductToInstagram(product) {
  const rt = await getRuntimeIntegrations();
  const ig = rt.instagram;
  if (!ig.enabled || !ig.businessAccountId || !ig.accessToken) {
    return { ok: false, skipped: true, reason: "Instagram is not enabled or configured." };
  }

  const imageUrl = resolvePublicImageUrl(product.image_url, rt.seo?.canonicalBaseUrl);
  if (!imageUrl || !imageUrl.startsWith("https://")) {
    return { ok: false, reason: "A public HTTPS image URL is required for Instagram." };
  }

  const caption = buildCaption(ig.captionTemplate, product, rt.seo?.canonicalBaseUrl);

  try {
    // Step 1: Create media container
    const createRes = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(ig.businessAccountId)}/media`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_url: imageUrl,
          caption,
          access_token: ig.accessToken,
        }),
      }
    );
    const createData = await createRes.json().catch(() => ({}));
    if (!createRes.ok || !createData.id) {
      return {
        ok: false,
        reason: createData.error?.message || "Instagram media container failed.",
      };
    }

    // Step 2: Publish container
    const pubRes = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(ig.businessAccountId)}/media_publish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creation_id: createData.id,
          access_token: ig.accessToken,
        }),
      }
    );
    const pubData = await pubRes.json().catch(() => ({}));
    if (!pubRes.ok || !pubData.id) {
      return {
        ok: false,
        reason: pubData.error?.message || "Instagram publish failed.",
      };
    }

    return { ok: true, postId: pubData.id };
  } catch (err) {
    return { ok: false, reason: err?.message || "Instagram API request failed." };
  }
}

export async function postProductToPinterest(product) {
  const rt = await getRuntimeIntegrations();
  const pin = rt.pinterest;
  if (!pin.enabled || !pin.boardId || !pin.accessToken) {
    return { ok: false, skipped: true, reason: "Pinterest is not enabled or configured." };
  }

  const baseUrl = String(pin.baseUrl || rt.seo?.canonicalBaseUrl || "https://www.handmadebestseller.com").replace(
    /\/+$/,
    ""
  );
  const imageUrl = resolvePublicImageUrl(product.image_url, baseUrl);
  if (!imageUrl || !imageUrl.startsWith("https://")) {
    return { ok: false, reason: "A public HTTPS image URL is required for Pinterest." };
  }

  const link = String(product.product_url || `${baseUrl}/`).slice(0, 2000);
  const title = String(product.title || "Handmade Moroccan Product").slice(0, 100);
  const description = String(
    product.description || `${title} — ${product.price || ""}. Handcrafted in Marrakech, Morocco.`
  ).slice(0, 500);

  try {
    const res = await fetch("https://api.pinterest.com/v5/pins", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pin.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        board_id: pin.boardId,
        title,
        description,
        link,
        media_source: {
          source_type: "image_url",
          url: imageUrl,
        },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.id) {
      return {
        ok: false,
        reason: data.message || "Pinterest pin creation failed.",
      };
    }

    return { ok: true, pinId: data.id };
  } catch (err) {
    return { ok: false, reason: err?.message || "Pinterest API request failed." };
  }
}

export async function autoPostNewProduct(product) {
  const rt = await getRuntimeIntegrations();
  const tasks = {};
  if (rt.instagram.enabled && rt.instagram.autoPostOnCreate) {
    tasks.instagram = await postProductToInstagram(product);
  }
  if (rt.pinterest.enabled && rt.pinterest.autoPostOnCreate) {
    tasks.pinterest = await postProductToPinterest(product);
  }
  return tasks;
}
