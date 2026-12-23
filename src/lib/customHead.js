// src/lib/customHead.js
// Parses arbitrary <head> snippets (Google Shopping verification <meta>, Microsoft Clarity, GA4, pixels, <link>, <style>)
// into structured tag objects for SSR <Head> and client DOM injection.

const VOID_TAGS = new Set(["meta", "link"]);
const CONTENT_TAGS = new Set(["script", "style", "noscript"]);

function parseAttributes(attrString) {
  const attrs = {};
  if (!attrString) return attrs;

  const regex =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = regex.exec(attrString)) !== null) {
    const rawName = match[1].toLowerCase();
    const val =
      match[2] !== undefined
        ? match[2]
        : match[3] !== undefined
        ? match[3]
        : match[4] !== undefined
        ? match[4]
        : "";
    if (rawName === "async" || rawName === "defer" || rawName === "nomodule") {
      attrs[rawName] = val === "false" ? false : true;
    } else {
      attrs[rawName] = val;
    }
  }
  return attrs;
}

export function parseCustomHeadHtml(html) {
  if (typeof html !== "string" || !html.trim()) return [];

  // Strip HTML comments before parsing tags
  const cleaned = html.replace(/<!--[\s\S]*?-->/g, "").trim();
  if (!cleaned) return [];

  const nodes = [];
  const tokenRegex =
    /<(script|style|noscript)(\s+[^>]*)?>([\s\S]*?)<\/\1>|<(meta|link)(\s+[^>]*?)\s*\/?>/gi;

  let match;
  while ((match = tokenRegex.exec(cleaned)) !== null) {
    if (match[1]) {
      const tag = match[1].toLowerCase();
      if (!CONTENT_TAGS.has(tag)) continue;
      nodes.push({
        tag,
        attrs: parseAttributes(match[2] || ""),
        inner: (match[3] || "").trim(),
      });
    } else if (match[4]) {
      const tag = match[4].toLowerCase();
      if (!VOID_TAGS.has(tag)) continue;
      nodes.push({
        tag,
        attrs: parseAttributes(match[5] || ""),
        inner: "",
      });
    }
  }

  return nodes;
}

const REACT_ATTR_MAP = {
  "http-equiv": "httpEquiv",
  crossorigin: "crossOrigin",
  charset: "charSet",
  referrerpolicy: "referrerPolicy",
  fetchpriority: "fetchPriority",
  nomodule: "noModule",
  imagesrcset: "imageSrcSet",
  imagesizes: "imageSizes",
  class: "className",
};

export function toReactProps(attrs) {
  const props = {};
  for (const [k, v] of Object.entries(attrs || {})) {
    const reactKey = REACT_ATTR_MAP[k] || k;
    props[reactKey] = v;
  }
  return props;
}
