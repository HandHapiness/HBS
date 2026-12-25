// src/components/CustomHeadInjector.jsx
import React, { useEffect } from "react";
import { parseCustomHeadHtml, toReactProps } from "@/lib/customHead";

function hashSnippet(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) ^ str.charCodeAt(i);
  }
  return (h >>> 0).toString(36);
}

/**
 * Returns true on local dev and AI Studio preview hostnames where third-party
 * tracking scripts (e.g. Microsoft Clarity) often trigger cross-origin "Script error." inside iframes.
 */
export function isPreviewHostname(hostname = "") {
  const host = String(hostname || "").toLowerCase().split(":")[0];
  if (!host) return false;
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.startsWith("ais-dev-") ||
    host.startsWith("ais-pre-") ||
    host.endsWith(".run.app")
  );
}

/**
 * Renders SSR-friendly JSX tags inside Next.js <Head> (meta, link, style, noscript, script).
 * Ensures search crawlers (e.g. Google Shopping / Merchant Center verification) see tags in raw HTML.
 */
export function renderCustomHeadTags(html, options = {}) {
  const { skipScripts = false } = options;
  const nodes = parseCustomHeadHtml(html);
  if (nodes.length === 0) return null;
  const sig = hashSnippet(html || "");

  return nodes.map((node, idx) => {
    const key = `hbs-head-${sig}-${idx}`;
    const props = {
      ...toReactProps(node.attrs),
      "data-hbs-custom-head": "1",
      "data-hbs-head-sig": sig,
    };

    if (node.tag === "meta") {
      return <meta key={key} {...props} />;
    }
    if (node.tag === "link") {
      return <link key={key} {...props} />;
    }
    if (node.tag === "style") {
      return (
        <style
          key={key}
          {...props}
          dangerouslySetInnerHTML={{ __html: node.inner || "" }}
        />
      );
    }
    if (node.tag === "noscript") {
      return (
        <noscript
          key={key}
          {...props}
          dangerouslySetInnerHTML={{ __html: node.inner || "" }}
        />
      );
    }
    if (node.tag === "script") {
      if (skipScripts) return null;
      if (node.attrs?.src) {
        return (
          <script
            key={key}
            crossOrigin={props.crossOrigin || "anonymous"}
            {...props}
          />
        );
      }
      return (
        <script
          key={key}
          {...props}
          dangerouslySetInnerHTML={{ __html: node.inner || "" }}
        />
      );
    }
    return null;
  });
}

/**
 * Client-side synchronizer for secondary storefront routes (/account, policy pages, etc.)
 * that didn't receive SSR <Head> injection, avoiding duplicate script execution
 * and skipping third-party scripts on preview/iframe hosts.
 */
export default function CustomHeadInjector({ html = "" }) {
  useEffect(() => {
    if (typeof document === "undefined" || typeof window === "undefined") return;
    const trimmed = typeof html === "string" ? html.trim() : "";
    const skipScripts = isPreviewHostname(window.location.hostname);

    if (!trimmed) {
      document
        .querySelectorAll('[data-hbs-custom-head="1"]')
        .forEach((el) => el.remove());
      return;
    }

    const sig = hashSnippet(trimmed);
    const existing = document.querySelectorAll('[data-hbs-custom-head="1"]');
    if (
      existing.length > 0 &&
      existing[0].getAttribute("data-hbs-head-sig") === sig
    ) {
      return;
    }

    existing.forEach((el) => el.remove());

    const nodes = parseCustomHeadHtml(trimmed);
    for (const node of nodes) {
      if (node.tag === "script" && skipScripts) continue;

      try {
        const el = document.createElement(node.tag);
        el.setAttribute("data-hbs-custom-head", "1");
        el.setAttribute("data-hbs-head-sig", sig);

        for (const [k, v] of Object.entries(node.attrs || {})) {
          if (typeof v === "boolean") {
            if (v) el.setAttribute(k, "");
          } else if (v !== undefined && v !== null) {
            el.setAttribute(k, String(v));
          }
        }

        if (node.tag === "script") {
          if (node.attrs?.src && !el.hasAttribute("crossorigin")) {
            el.setAttribute("crossorigin", "anonymous");
          }
          if (node.inner) {
            el.text = node.inner;
          }
          el.async = node.attrs?.async !== undefined ? Boolean(node.attrs.async) : true;
          el.onerror = () => {};
        } else if (node.inner) {
          el.innerHTML = node.inner;
        }

        document.head.appendChild(el);
      } catch {
        // Ignore malformed or blocked custom head snippets
      }
    }
  }, [html]);

  return null;
}
