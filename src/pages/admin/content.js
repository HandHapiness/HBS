// src/pages/admin/content.js
import Head from "next/head";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import {
  DEFAULT_CONFIG as DEFAULT_GRID,
  BG_PATTERN_OPTIONS,
  BG_IMAGE_LAYOUTS,
  BG_IMAGE_BLEND_MODES,
} from "@/components/grid/gridConfig";
import {
  LAYOUT_SLOTS,
  LAYOUT_ITEMS,
  DEFAULT_LAYOUT,
  sanitizeLayout,
  DEFAULT_BUTTON_COLORS,
  BUTTON_COLOR_FIELDS,
  sanitizeButtonColors,
} from "@/lib/layoutConfig";

import {
  DEFAULT_PREFERENCES,
  SUPPORTED_CURRENCIES,
  sanitizePreferences,
} from "@/lib/currency";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";
import {
  DEFAULT_BRAND_NAME,
  DEFAULT_BRAND_NAME_COMPACT,
} from "@/lib/branding";

export default function AdminContent() {
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState({
    header: {
      brandFullName: DEFAULT_BRAND_NAME,
      brandCompactName: DEFAULT_BRAND_NAME_COMPACT,
      brandName: "",
      brandSuffix: "",
      tagline: "",
      quoteText: "",
      logoUrl: "/logo.jpg",
      darkLogoUrl: "",
    },
    buttons: { buyNow: "", wholesale: "", description: "", gallery: "", contact: "" },
    collections: [],
    grid: DEFAULT_GRID,
    layout: { ...DEFAULT_LAYOUT },
    buttonColors: { ...DEFAULT_BUTTON_COLORS },
    preferences: { ...DEFAULT_PREFERENCES },
    footer: { copyright: "", links: [] },
    stripe: { enabled: false, currency: "usd" },
    wholesale: { minOrder: 100, standardMinOrder: 100, showFaireLink: false },
    customHeadHtml: "",
  });
  const [autoSwap, setAutoSwap] = useState(true);
  const [newCatName, setNewCatName] = useState("");
  const [newCatBrand, setNewCatBrand] = useState("");

  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingBgPng, setUploadingBgPng] = useState(false);
  const [uploadingLogoMode, setUploadingLogoMode] = useState(""); // "light" | "dark" | ""
  const bgFileInputRef = useRef(null);
  const lightLogoInputRef = useRef(null);
  const darkLogoInputRef = useRef(null);

  useEffect(() => {
    fetch("/api/admin/content", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setContent({
          ...data,
          header: {
            brandFullName: DEFAULT_BRAND_NAME,
            brandCompactName: DEFAULT_BRAND_NAME_COMPACT,
            brandName: "",
            brandSuffix: "",
            tagline: "",
            quoteText: "",
            logoUrl: "/logo.jpg",
            darkLogoUrl: "",
            ...(data.header || {}),
          },
          buttons: data.buttons || { buyNow: "", wholesale: "", description: "", gallery: "", contact: "" },
          collections: Array.isArray(data.collections) ? data.collections : [],
          grid: { ...DEFAULT_GRID, ...(data.grid || {}) },
          layout: sanitizeLayout(data.layout),
          buttonColors: sanitizeButtonColors(data.buttonColors),
          preferences: sanitizePreferences(data.preferences),
          footer: data.footer || { copyright: "", links: [] },
          stripe: data.stripe || { enabled: false, currency: "usd" },
          wholesale: {
            minOrder: Number(data.wholesale?.minOrder) >= 1 ? Number(data.wholesale.minOrder) : 100,
            standardMinOrder:
              Number(data.wholesale?.standardMinOrder) >= 1
                ? Number(data.wholesale.standardMinOrder)
                : Number(data.wholesale?.minOrder) >= 1
                ? Number(data.wholesale.minOrder)
                : 100,
            showFaireLink: Boolean(data.wholesale?.showFaireLink),
          },
          customHeadHtml: typeof data.customHeadHtml === "string" ? data.customHeadHtml : "",
        });
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load CMS content:", err);
        setLoading(false);
      });
  }, []);

  const handleHeaderChange = (field, val) => {
    setContent((prev) => ({
      ...prev,
      header: { ...prev.header, [field]: val },
    }));
  };

  const handleLogoUpload = async (mode, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg("");
    setSuccessMsg("");
    setUploadingLogoMode(mode);
    const token = localStorage.getItem("admin_token");

    try {
      const formData = new FormData();
      formData.append("files", file);
      const res = await fetch("/api/admin/upload?folder=branding", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      const uploadedUrl = data?.files?.[0]?.url || data?.url;
      if (!res.ok || !uploadedUrl) {
        throw new Error(data?.error || "Failed to upload logo image");
      }
      const field = mode === "dark" ? "darkLogoUrl" : "logoUrl";
      setContent((prev) => ({
        ...prev,
        header: { ...(prev.header || {}), [field]: uploadedUrl },
      }));
      setSuccessMsg(
        `${mode === "dark" ? "Dark Mode Logo" : "Light Mode Logo"} uploaded! Click "Save Website Changes" to publish.`
      );
    } catch (err) {
      setErrorMsg(err.message || "Logo upload failed");
    } finally {
      setUploadingLogoMode("");
    }
  };

  const handlePreferenceChange = (field, val) => {
    setContent((prev) => ({
      ...prev,
      preferences: {
        ...sanitizePreferences(prev.preferences),
        [field]: val,
      },
    }));
  };

  const togglePreferenceArrayItem = (field, code) => {
    setContent((prev) => {
      const prefs = sanitizePreferences(prev.preferences);
      const current = Array.isArray(prefs[field]) ? prefs[field] : [];
      const exists = current.includes(code);
      if (exists && current.length <= 1) {
        return prev; // Keep at least 1 enabled
      }
      const next = exists ? current.filter((c) => c !== code) : [...current, code];
      const updates = { ...prefs, [field]: next };
      if (field === "enabledLanguages" && !next.includes(prefs.defaultLanguage)) {
        updates.defaultLanguage = next[0];
      }
      if (field === "enabledCurrencies" && !next.includes(prefs.defaultCurrency)) {
        updates.defaultCurrency = next[0];
      }
      return { ...prev, preferences: updates };
    });
  };

  const handleCurrencyRateChange = (code, rawVal) => {
    const num = Number(rawVal);
    setContent((prev) => {
      const prefs = sanitizePreferences(prev.preferences);
      return {
        ...prev,
        preferences: {
          ...prefs,
          currencyRates: {
            ...prefs.currencyRates,
            [code]: Number.isFinite(num) && num > 0 ? num : rawVal,
          },
        },
      };
    });
  };

  const handleButtonsChange = (field, val) => {
    setContent((prev) => ({
      ...prev,
      buttons: { ...prev.buttons, [field]: val },
    }));
  };

  const handleGridChange = (field, val) => {
    setContent((prev) => ({
      ...prev,
      grid: { ...(prev.grid || DEFAULT_GRID), [field]: Number(val) },
    }));
  };

  const handleBgFieldChange = (field, val) => {
    setContent((prev) => ({
      ...prev,
      grid: { ...(prev.grid || DEFAULT_GRID), [field]: val },
    }));
  };

  const handleBgMediaUpload = async (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    e.target.value = "";
    if (selectedFiles.length === 0) return;

    setErrorMsg("");
    setSuccessMsg("");
    setUploadingBgPng(true);
    const token = localStorage.getItem("admin_token");

    try {
      const formData = new FormData();
      selectedFiles.forEach((file) => {
        formData.append("files", file);
      });
      const res = await fetch("/api/admin/upload?folder=backgrounds", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });
      const data = await res.json();
      const uploadedFiles = Array.isArray(data?.files) && data.files.length > 0
        ? data.files
        : data?.url
        ? [{
            id: `bg_${Date.now()}`,
            url: data.url,
            sourceUrl: data.url,
            name: selectedFiles[0]?.name || "background",
            ext: (selectedFiles[0]?.name || "").split(".").pop()?.toLowerCase() || "png",
            isMotion: false,
            converted: false,
          }]
        : [];

      if (!res.ok || uploadedFiles.length === 0) {
        throw new Error(data?.error || "Failed to upload background media");
      }

      const firstRenderable = uploadedFiles.find(
        (f) => !String(f.url || "").toLowerCase().endsWith(".eps")
      ) || uploadedFiles[0];

      setContent((prev) => {
        const currentGrid = prev.grid || DEFAULT_GRID;
        const existingLib = Array.isArray(currentGrid.bgImageLibrary)
          ? currentGrid.bgImageLibrary
          : [];
        const existingUrls = new Set(existingLib.map((item) => item.url));
        const newEntries = uploadedFiles
          .filter((item) => item?.url && !existingUrls.has(item.url))
          .map((item) => ({
            id: item.id || `bg_${Date.now()}_${Math.round(Math.random() * 1e6)}`,
            url: item.url,
            sourceUrl: item.sourceUrl || item.url,
            name: item.name || "background",
            ext: item.ext || "png",
            isMotion: Boolean(item.isMotion || item.ext === "eps"),
            converted: Boolean(item.converted),
          }));

        return {
          ...prev,
          grid: {
            ...currentGrid,
            bgPattern: "custom-png",
            bgImageUrl: firstRenderable.url,
            bgImageLibrary: [...newEntries, ...existingLib].slice(0, 50),
          },
        };
      });

      const epsConvertedCount = uploadedFiles.filter((f) => f.ext === "eps" && f.converted).length;
      const epsWarnings = uploadedFiles.filter((f) => f.warning).map((f) => `${f.name}: ${f.warning}`);
      const fileErrors = Array.isArray(data?.errors) ? data.errors : [];

      const parts = [
        `${uploadedFiles.length} file${uploadedFiles.length > 1 ? "s" : ""} uploaded to library`,
      ];
      if (epsConvertedCount > 0) {
        parts.push(`${epsConvertedCount} EPS motion file${epsConvertedCount > 1 ? "s" : ""} converted for 3D`);
      }
      parts.push("Click 'Save Website Changes' to publish.");
      setSuccessMsg(parts.join(" • "));

      if (fileErrors.length > 0 || epsWarnings.length > 0) {
        const errLines = [
          ...fileErrors.map((fe) => `${fe.name}: ${fe.error}`),
          ...epsWarnings,
        ];
        setErrorMsg(errLines.join(" | "));
      }
    } catch (err) {
      setErrorMsg(err.message || "Background media upload failed");
    } finally {
      setUploadingBgPng(false);
    }
  };

  const handleSelectBgLibraryItem = (item) => {
    if (!item?.url) return;
    setContent((prev) => ({
      ...prev,
      grid: {
        ...(prev.grid || DEFAULT_GRID),
        bgPattern: "custom-png",
        bgImageUrl: item.url,
      },
    }));
  };

  const handleRemoveBgLibraryItem = (itemUrl) => {
    setContent((prev) => {
      const currentGrid = prev.grid || DEFAULT_GRID;
      const nextLib = (Array.isArray(currentGrid.bgImageLibrary) ? currentGrid.bgImageLibrary : []).filter(
        (it) => it.url !== itemUrl
      );
      const removedActive = currentGrid.bgImageUrl === itemUrl;
      const nextUrl = removedActive ? (nextLib[0]?.url || "") : currentGrid.bgImageUrl;
      return {
        ...prev,
        grid: {
          ...currentGrid,
          bgImageLibrary: nextLib,
          bgImageUrl: nextUrl,
          bgPattern:
            removedActive && !nextUrl && currentGrid.bgPattern === "custom-png"
              ? "topography"
              : currentGrid.bgPattern || "topography",
        },
      };
    });
  };

  const handleLayoutChange = (itemKey, nextSlot) => {
    setContent((prev) => {
      const current = sanitizeLayout(prev.layout);
      const prevSlot = current[itemKey];
      const updated = { ...current, [itemKey]: nextSlot };

      // Automatically swap with any item already occupying the target slot
      if (autoSwap && nextSlot !== "hidden") {
        const occupant = LAYOUT_ITEMS.find(
          (it) => it.key !== itemKey && current[it.key] === nextSlot
        );
        if (occupant) {
          updated[occupant.key] = prevSlot;
        }
      }

      return { ...prev, layout: updated };
    });
  };

  const handleResetLayout = () => {
    setContent((prev) => ({ ...prev, layout: { ...DEFAULT_LAYOUT } }));
  };

  const handleButtonColorChange = (field, val) => {
    setContent((prev) => ({
      ...prev,
      buttonColors: {
        ...sanitizeButtonColors(prev.buttonColors),
        [field]: val,
      },
    }));
  };

  const handleResetButtonColors = () => {
    setContent((prev) => ({
      ...prev,
      buttonColors: { ...DEFAULT_BUTTON_COLORS },
    }));
  };

  const handleFooterChange = (field, val) => {
    setContent((prev) => ({
      ...prev,
      footer: { ...prev.footer, [field]: val },
    }));
  };

  const handleStripeChange = (field, val) => {
    setContent((prev) => ({
      ...prev,
      stripe: { ...prev.stripe, [field]: val },
    }));
  };

  const handleWholesaleChange = (field, val) => {
    const nextVal = typeof val === "boolean" ? val : Number.isFinite(Number(val)) ? Number(val) : val;
    setContent((prev) => ({
      ...prev,
      wholesale: {
        ...(prev.wholesale || { minOrder: 100, standardMinOrder: 100, showFaireLink: false }),
        [field]: nextVal,
      },
    }));
  };

  const handleAddCategory = () => {
    const cleanName = newCatName.trim();
    const cleanBrand = newCatBrand.trim() || cleanName;
    if (!cleanName) return;
    setContent((prev) => {
      const list = Array.isArray(prev.collections) ? [...prev.collections] : [];
      const allIdx = list.findIndex((c) => c.brand === "all");
      const entry = { name: cleanName, brand: cleanBrand };
      if (allIdx >= 0) {
        list.splice(allIdx, 0, entry);
      } else {
        list.push(entry);
      }
      return { ...prev, collections: list };
    });
    setNewCatName("");
    setNewCatBrand("");
  };

  const handleRemoveCategory = (idx) => {
    setContent((prev) => ({
      ...prev,
      collections: (prev.collections || []).filter((_, i) => i !== idx),
    }));
  };

  const handleCategoryChange = (idx, field, val) => {
    setContent((prev) => ({
      ...prev,
      collections: (prev.collections || []).map((c, i) =>
        i === idx ? { ...c, [field]: val } : c
      ),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");
    setSaving(true);

    const token = localStorage.getItem("admin_token");

    try {
      const res = await fetch("/api/admin/content", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(content),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update content");

      setSuccessMsg("CMS Content updated successfully!");
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout>
        <div style={{ color: "#aaa", fontSize: "14px" }}>Loading content editor...</div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <Head>
        <title>Website Editor - handmadebestseller</title>
      </Head>

      <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h1 style={{ fontSize: "28px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>
              CMS Website Editor
            </h1>
            <p style={{ fontSize: "14px", color: "#aaa", margin: 0 }}>
              Edit header, footer, button labels, product card size, and toggle Stripe payments integration.
            </p>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              background: "#a855f7",
              color: "#fff",
              border: "none",
              borderRadius: "10px",
              padding: "10px 24px",
              fontSize: "13.5px",
              fontWeight: "600",
              cursor: saving ? "not-allowed" : "pointer",
              transition: "opacity 0.2s",
              opacity: saving ? 0.7 : 1,
            }}
            onMouseEnter={(e) => { if (!saving) e.currentTarget.style.opacity = 0.9; }}
            onMouseLeave={(e) => { if (!saving) e.currentTarget.style.opacity = 1; }}
          >
            {saving ? "Saving..." : "Save Website Changes"}
          </button>
        </div>

        {successMsg && (
          <div style={{ background: "rgba(34, 197, 94, 0.1)", border: "1px solid rgba(34, 197, 94, 0.2)", color: "#4ade80", padding: "12px 16px", borderRadius: "12px", fontSize: "13.5px" }}>
            {successMsg}
          </div>
        )}

        {errorMsg && (
          <div style={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", color: "#f87171", padding: "12px 16px", borderRadius: "12px", fontSize: "13.5px" }}>
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
          {/* Menu & Header Layout Positions */}
          <div style={sectionStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap", marginBottom: "20px" }}>
              <div>
                <h3 style={{ ...sectionTitleStyle, margin: "0 0 6px" }}>Menu & Header Layout Positions</h3>
                <p style={{ fontSize: "13px", color: "#aaa", margin: 0 }}>
                  Choose where each menu, logo, wordmark, and action bar sits in the storefront Header or Footer (or hide it). Changes take effect after clicking Save.
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "12.5px", color: "#ddd", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={autoSwap}
                    onChange={(e) => setAutoSwap(e.target.checked)}
                    style={{ accentColor: "#a855f7", cursor: "pointer" }}
                  />
                  Auto-swap occupied slots
                </label>
                <button
                  type="button"
                  onClick={handleResetLayout}
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.12)",
                    color: "#e5e5e5",
                    borderRadius: "9px",
                    padding: "8px 13px",
                    fontSize: "12.5px",
                    fontWeight: "600",
                    cursor: "pointer",
                  }}
                >
                  Reset Default Layout
                </button>
              </div>
            </div>

            {/* Live 6-Slot Visual Wireframe Preview */}
            <div
              style={{
                background: "rgba(0,0,0,0.28)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: "14px",
                padding: "14px",
                marginBottom: "22px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              {/* Header row */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                {["top-left", "top-center", "top-right"].map((slotId) => {
                  const slotMeta = LAYOUT_SLOTS.find((s) => s.id === slotId);
                  const placed = LAYOUT_ITEMS.filter(
                    (it) => (content.layout?.[it.key] || it.defaultSlot) === slotId
                  );
                  return (
                    <div
                      key={slotId}
                      style={{
                        minHeight: "54px",
                        borderRadius: "10px",
                        padding: "8px 10px",
                        border: placed.length > 1 ? "1px solid rgba(245,158,11,0.6)" : "1px dashed rgba(255,255,255,0.16)",
                        background: placed.length > 0 ? "rgba(168,85,247,0.12)" : "rgba(255,255,255,0.02)",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: slotId.endsWith("left") ? "flex-start" : slotId.endsWith("right") ? "flex-end" : "center",
                        justifyContent: "center",
                        gap: "4px",
                      }}
                    >
                      <span style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.06em", color: "#888" }}>
                        {slotMeta?.label}
                      </span>
                      {placed.length === 0 ? (
                        <span style={{ fontSize: "11px", color: "#555" }}>Empty</span>
                      ) : (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", justifyContent: slotId.endsWith("center") ? "center" : slotId.endsWith("right") ? "flex-end" : "flex-start" }}>
                          {placed.map((it) => (
                            <span
                              key={it.key}
                              style={{
                                fontSize: "11px",
                                fontWeight: "600",
                                color: "#f5f3ff",
                                background: placed.length > 1 ? "rgba(245,158,11,0.35)" : "rgba(168,85,247,0.45)",
                                padding: "3px 8px",
                                borderRadius: "999px",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {it.shortLabel}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Stage placeholder */}
              <div
                style={{
                  height: "44px",
                  borderRadius: "10px",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.05)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "11px",
                  color: "#666",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                3D Product Grid
              </div>

              {/* Footer row */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                {["bottom-left", "bottom-center", "bottom-right"].map((slotId) => {
                  const slotMeta = LAYOUT_SLOTS.find((s) => s.id === slotId);
                  const placed = LAYOUT_ITEMS.filter(
                    (it) => (content.layout?.[it.key] || it.defaultSlot) === slotId
                  );
                  return (
                    <div
                      key={slotId}
                      style={{
                        minHeight: "54px",
                        borderRadius: "10px",
                        padding: "8px 10px",
                        border: placed.length > 1 ? "1px solid rgba(245,158,11,0.6)" : "1px dashed rgba(255,255,255,0.16)",
                        background: placed.length > 0 ? "rgba(168,85,247,0.12)" : "rgba(255,255,255,0.02)",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: slotId.endsWith("left") ? "flex-start" : slotId.endsWith("right") ? "flex-end" : "center",
                        justifyContent: "center",
                        gap: "4px",
                      }}
                    >
                      <span style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.06em", color: "#888" }}>
                        {slotMeta?.label}
                      </span>
                      {placed.length === 0 ? (
                        <span style={{ fontSize: "11px", color: "#555" }}>Empty</span>
                      ) : (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", justifyContent: slotId.endsWith("center") ? "center" : slotId.endsWith("right") ? "flex-end" : "flex-start" }}>
                          {placed.map((it) => (
                            <span
                              key={it.key}
                              style={{
                                fontSize: "11px",
                                fontWeight: "600",
                                color: "#f5f3ff",
                                background: placed.length > 1 ? "rgba(245,158,11,0.35)" : "rgba(168,85,247,0.45)",
                                padding: "3px 8px",
                                borderRadius: "999px",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {it.shortLabel}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Hidden row if any items are hidden */}
              {LAYOUT_ITEMS.some((it) => (content.layout?.[it.key] || it.defaultSlot) === "hidden") && (
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", paddingTop: "6px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                  <span style={{ fontSize: "10.5px", color: "#f87171", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    Hidden:
                  </span>
                  {LAYOUT_ITEMS.filter((it) => (content.layout?.[it.key] || it.defaultSlot) === "hidden").map((it) => (
                    <span key={it.key} style={{ fontSize: "11px", color: "#fca5a5", background: "rgba(239,68,68,0.16)", padding: "2px 8px", borderRadius: "999px" }}>
                      {it.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Per-Item Position Dropdowns */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "12px" }}>
              {LAYOUT_ITEMS.map((item) => {
                const currentSlot = content.layout?.[item.key] || item.defaultSlot;
                return (
                  <div
                    key={item.key}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                      padding: "12px 14px",
                      borderRadius: "12px",
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: "13.5px", fontWeight: "600", color: "#fff" }}>
                        {item.label}
                      </div>
                      <div style={{ fontSize: "11.5px", color: "#888", marginTop: "2px" }}>
                        {item.desc}
                      </div>
                    </div>
                    <select
                      value={currentSlot}
                      onChange={(e) => handleLayoutChange(item.key, e.target.value)}
                      style={{
                        background: "#16161b",
                        color: "#fff",
                        border: "1px solid rgba(255,255,255,0.14)",
                        borderRadius: "9px",
                        padding: "8px 10px",
                        fontSize: "12.5px",
                        fontWeight: "600",
                        cursor: "pointer",
                        outline: "none",
                        flexShrink: 0,
                      }}
                    >
                      {LAYOUT_SLOTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Button & Menu Colors */}
          <div style={sectionStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap", marginBottom: "20px" }}>
              <div>
                <h3 style={{ ...sectionTitleStyle, margin: "0 0 6px" }}>Button & Menu Colors</h3>
                <p style={{ fontSize: "13px", color: "#aaa", margin: 0 }}>
                  Customize colors for Policies, Chat, Account, Cart, Wholesale Unlock, and mobile hamburger menu buttons.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetButtonColors}
                style={{
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  color: "#e5e5e5",
                  borderRadius: "9px",
                  padding: "8px 13px",
                  fontSize: "12.5px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Reset Default Colors
              </button>
            </div>

            {/* Live Button Preview Strip */}
            {(() => {
              const bc = sanitizeButtonColors(content.buttonColors);
              return (
                <div
                  style={{
                    background: "#f0f0f0",
                    borderRadius: "14px",
                    padding: "16px 20px",
                    marginBottom: "20px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "12px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        height: "30px",
                        padding: "0 12px",
                        borderRadius: "999px",
                        background: bc.btnBg,
                        color: bc.btnText,
                        border: `1px solid ${bc.btnBorder}`,
                        fontSize: "11px",
                        fontWeight: "600",
                      }}
                    >
                      Shipping
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        height: "30px",
                        padding: "0 12px",
                        borderRadius: "999px",
                        background: bc.btnHoverBg,
                        color: bc.btnHoverText,
                        border: `1px solid ${bc.btnHoverBg}`,
                        fontSize: "11px",
                        fontWeight: "600",
                      }}
                    >
                      Hover State
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        height: "30px",
                        padding: "0 12px",
                        borderRadius: "999px",
                        background: bc.accentBg,
                        color: bc.accentText,
                        fontSize: "11px",
                        fontWeight: "600",
                      }}
                    >
                      Cart (2)
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "32px",
                        height: "32px",
                        borderRadius: "9px",
                        background: bc.btnBg,
                        color: bc.btnText,
                        border: `1px solid ${bc.btnBorder}`,
                        fontSize: "14px",
                        fontWeight: "700",
                      }}
                    >
                      ☰
                    </span>
                  </div>
                  <span style={{ fontSize: "11px", fontWeight: "700", letterSpacing: "0.08em", color: bc.navText, textTransform: "uppercase" }}>
                    Collections · Contact
                  </span>
                </div>
              );
            })()}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "12px" }}>
              {BUTTON_COLOR_FIELDS.map((field) => {
                const hex = sanitizeButtonColors(content.buttonColors)[field.key];
                return (
                  <div
                    key={field.key}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                      padding: "11px 14px",
                      borderRadius: "12px",
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: "13px", fontWeight: "600", color: "#fff" }}>
                        {field.label}
                      </div>
                      <div style={{ fontSize: "11px", color: "#888", marginTop: "2px" }}>
                        {field.desc}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                      <input
                        type="color"
                        value={hex}
                        onChange={(e) => handleButtonColorChange(field.key, e.target.value)}
                        style={{
                          width: "34px",
                          height: "30px",
                          border: "1px solid rgba(255,255,255,0.18)",
                          borderRadius: "7px",
                          background: "transparent",
                          padding: "1px",
                          cursor: "pointer",
                        }}
                      />
                      <span style={{ fontFamily: "monospace", fontSize: "11.5px", color: "#ccc", width: "62px" }}>
                        {hex}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Product Card Size & Grid Layout */}
          <div style={sectionStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap", marginBottom: "18px" }}>
              <div>
                <h3 style={{ ...sectionTitleStyle, margin: "0 0 6px" }}>Product Card Size & Grid Layout</h3>
                <p style={{ fontSize: "13px", color: "#aaa", margin: 0 }}>
                  Control card sizes, spacing, columns, or launch the Live 3D Studio to visually adjust curve, zoom, camera physics, transitions, fog, and background shader.
                </p>
              </div>
              <Link
                href="/admin/studio"
                style={{
                  background: "linear-gradient(135deg, #a855f7, #7c3aed)",
                  color: "#fff",
                  textDecoration: "none",
                  borderRadius: "10px",
                  padding: "10px 16px",
                  fontSize: "13px",
                  fontWeight: "600",
                  whiteSpace: "nowrap",
                  boxShadow: "0 6px 20px rgba(168, 85, 247, 0.25)",
                }}
              >
                Open Live 3D Studio →
              </Link>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px" }}>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>
                  Product Card Size: <strong style={{ color: "#fff" }}>{Number(content.grid?.itemSize ?? 2.5).toFixed(1)}</strong>
                </label>
                <input
                  type="range"
                  min="1.5"
                  max="5.5"
                  step="0.1"
                  value={content.grid?.itemSize ?? 2.5}
                  onChange={(e) => handleGridChange("itemSize", e.target.value)}
                  style={{ accentColor: "#a855f7", cursor: "pointer" }}
                />
                <span style={{ fontSize: "11px", color: "#666" }}>Default: 2.5 (1.5 Compact → 5.5 Extra Large)</span>
              </div>

              <div style={inputGroupStyle}>
                <label style={labelStyle}>
                  Card Spacing (Gap): <strong style={{ color: "#fff" }}>{Number(content.grid?.gap ?? 0.55).toFixed(2)}</strong>
                </label>
                <input
                  type="range"
                  min="0.25"
                  max="1.8"
                  step="0.05"
                  value={content.grid?.gap ?? 0.55}
                  onChange={(e) => handleGridChange("gap", e.target.value)}
                  style={{ accentColor: "#a855f7", cursor: "pointer" }}
                />
                <span style={{ fontSize: "11px", color: "#666" }}>Default: 0.55 (Space for price & wholesale badge)</span>
              </div>

              <div style={inputGroupStyle}>
                <label style={labelStyle}>
                  Product Title Size: <strong style={{ color: "#fff" }}>{Number(content.grid?.titleFontSize ?? 1.35).toFixed(2)}×</strong>
                </label>
                <input
                  type="range"
                  min="0.8"
                  max="2.2"
                  step="0.05"
                  value={content.grid?.titleFontSize ?? 1.35}
                  onChange={(e) => handleGridChange("titleFontSize", e.target.value)}
                  style={{ accentColor: "#a855f7", cursor: "pointer" }}
                />
                <span style={{ fontSize: "11px", color: "#666" }}>Default: 1.35× (0.8× Small → 2.2× Large)</span>
              </div>

              <div style={inputGroupStyle}>
                <label style={labelStyle}>
                  Product Price Size: <strong style={{ color: "#fff" }}>{Number(content.grid?.priceFontSize ?? 1.35).toFixed(2)}×</strong>
                </label>
                <input
                  type="range"
                  min="0.8"
                  max="2.2"
                  step="0.05"
                  value={content.grid?.priceFontSize ?? 1.35}
                  onChange={(e) => handleGridChange("priceFontSize", e.target.value)}
                  style={{ accentColor: "#a855f7", cursor: "pointer" }}
                />
                <span style={{ fontSize: "11px", color: "#666" }}>Default: 1.35× (0.8× Small → 2.2× Large)</span>
              </div>

              <div style={inputGroupStyle}>
                <label style={labelStyle}>Columns per Row</label>
                <select
                  value={content.grid?.gridCols ?? 10}
                  onChange={(e) => handleGridChange("gridCols", e.target.value)}
                  style={inputStyle}
                >
                  <option value={4}>4 columns</option>
                  <option value={5}>5 columns</option>
                  <option value={6}>6 columns</option>
                  <option value={8}>8 columns</option>
                  <option value={10}>10 columns (Full Width Default)</option>
                  <option value={12}>12 columns (Ultrawide)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Background Shader Pattern & Custom Media Library (PNG / JPG / JPEG / WebP / SVG / EPS) */}
          <div style={sectionStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap", marginBottom: "20px" }}>
              <div>
                <h3 style={{ ...sectionTitleStyle, margin: "0 0 6px" }}>Background Shader &amp; Media Library</h3>
                <p style={{ fontSize: "13px", color: "#aaa", margin: 0 }}>
                  Switch between the original topography, 5 Moroccan &amp; organic shader shapes, or upload multiple PNG, JPG, JPEG, WebP, SVG, and EPS motion background files.
                </p>
              </div>
              <Link
                href="/admin/studio"
                style={{
                  background: "rgba(168,85,247,0.16)",
                  border: "1px solid rgba(168,85,247,0.38)",
                  color: "#e9d5ff",
                  textDecoration: "none",
                  borderRadius: "10px",
                  padding: "9px 14px",
                  fontSize: "12.5px",
                  fontWeight: "600",
                  whiteSpace: "nowrap",
                }}
              >
                Preview Live in 3D Studio →
              </Link>
            </div>

            {/* Pattern / Shape Selector Grid */}
            <div style={{ marginBottom: "22px" }}>
              <label style={{ ...labelStyle, display: "block", marginBottom: "10px" }}>
                Shape / Pattern
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "10px" }}>
                {BG_PATTERN_OPTIONS.map((opt) => {
                  const active = (content.grid?.bgPattern || "topography") === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleBgFieldChange("bgPattern", opt.id)}
                      style={{
                        textAlign: "left",
                        padding: "12px 14px",
                        borderRadius: "12px",
                        border: active
                          ? "1px solid rgba(168,85,247,0.85)"
                          : "1px solid rgba(255,255,255,0.08)",
                        background: active
                          ? "rgba(168,85,247,0.16)"
                          : "rgba(255,255,255,0.03)",
                        color: "#fff",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: "5px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                        <span style={{ fontSize: "13px", fontWeight: "600", color: "#fff" }}>
                          {opt.label}
                        </span>
                        {opt.isProposal && (
                          <span
                            style={{
                              fontSize: "10px",
                              fontWeight: "700",
                              textTransform: "uppercase",
                              letterSpacing: "0.04em",
                              padding: "2px 6px",
                              borderRadius: "6px",
                              background: "rgba(168,85,247,0.28)",
                              color: "#e9d5ff",
                            }}
                          >
                            New
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: "11.5px", color: "#9ca3af", lineHeight: 1.35 }}>
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Shader Parameters (Line Color, Opacity, Wave Speed, Pattern Scale, Line Thickness) */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "18px", marginBottom: "22px" }}>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Line Color</label>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "6px 10px", borderRadius: "10px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                  <input
                    type="color"
                    value={content.grid?.bgColor || "#e0e0e0"}
                    onChange={(e) => handleBgFieldChange("bgColor", e.target.value)}
                    style={{ width: "34px", height: "28px", border: "none", background: "transparent", cursor: "pointer" }}
                  />
                  <span style={{ fontFamily: "monospace", fontSize: "12.5px", color: "#ddd" }}>
                    {content.grid?.bgColor || "#e0e0e0"}
                  </span>
                </div>
              </div>

              <div style={inputGroupStyle}>
                <label style={labelStyle}>
                  Opacity: <strong style={{ color: "#fff" }}>{Number(content.grid?.bgOpacity ?? 0.4).toFixed(2)}</strong>
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.02"
                  value={content.grid?.bgOpacity ?? 0.4}
                  onChange={(e) => handleGridChange("bgOpacity", e.target.value)}
                  style={{ accentColor: "#a855f7", cursor: "pointer" }}
                />
              </div>

              <div style={inputGroupStyle}>
                <label style={labelStyle}>
                  Wave Speed: <strong style={{ color: "#fff" }}>{Number(content.grid?.bgSpeed ?? 0.05).toFixed(3)}</strong>
                </label>
                <input
                  type="range"
                  min="0"
                  max="0.5"
                  step="0.005"
                  value={content.grid?.bgSpeed ?? 0.05}
                  onChange={(e) => handleGridChange("bgSpeed", e.target.value)}
                  style={{ accentColor: "#a855f7", cursor: "pointer" }}
                />
              </div>

              <div style={inputGroupStyle}>
                <label style={labelStyle}>
                  Pattern Scale: <strong style={{ color: "#fff" }}>{Number(content.grid?.bgScale ?? 3.0).toFixed(2)}</strong>
                </label>
                <input
                  type="range"
                  min="0.5"
                  max="15"
                  step="0.25"
                  value={content.grid?.bgScale ?? 3.0}
                  onChange={(e) => handleGridChange("bgScale", e.target.value)}
                  style={{ accentColor: "#a855f7", cursor: "pointer" }}
                />
              </div>

              <div style={inputGroupStyle}>
                <label style={labelStyle}>
                  Line Thickness: <strong style={{ color: "#fff" }}>{Number(content.grid?.bgLineThickness ?? 0.03).toFixed(3)}</strong>
                </label>
                <input
                  type="range"
                  min="0.005"
                  max="0.2"
                  step="0.005"
                  value={content.grid?.bgLineThickness ?? 0.03}
                  onChange={(e) => handleGridChange("bgLineThickness", e.target.value)}
                  style={{ accentColor: "#a855f7", cursor: "pointer" }}
                />
              </div>
            </div>

            {/* Custom Multi-File Media Upload Box (PNG, JPG, JPEG, WebP, SVG, EPS Motion) */}
            <div
              style={{
                background: "rgba(0,0,0,0.25)",
                border: "1px dashed rgba(255,255,255,0.16)",
                borderRadius: "14px",
                padding: "18px",
                display: "flex",
                flexDirection: "column",
                gap: "16px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "16px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "14px", flex: "1 1 280px" }}>
                  <div
                    style={{
                      width: "68px",
                      height: "68px",
                      borderRadius: "12px",
                      border: "1px solid rgba(255,255,255,0.14)",
                      backgroundImage:
                        "linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%)",
                      backgroundSize: "14px 14px",
                      backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0",
                      backgroundColor: "#18181b",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                      flexShrink: 0,
                    }}
                  >
                    {content.grid?.bgImageUrl &&
                    !String(content.grid.bgImageUrl).toLowerCase().endsWith(".eps") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={content.grid.bgImageUrl}
                        alt="Active background preview"
                        style={{ width: "100%", height: "100%", objectFit: "contain" }}
                      />
                    ) : (
                      <span style={{ fontSize: "10px", color: "#a1a1aa", fontWeight: "700", textAlign: "center", lineHeight: 1.2 }}>
                        {String(content.grid?.bgImageUrl || "").toLowerCase().endsWith(".eps")
                          ? "EPS"
                          : "MEDIA"}
                      </span>
                    )}
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "13.5px", fontWeight: "600", color: "#fff" }}>
                      Custom Background Media (PNG, JPG, JPEG, WebP, SVG, EPS)
                    </div>
                    <div style={{ fontSize: "12px", color: "#9ca3af", marginTop: "3px", wordBreak: "break-word" }}>
                      {content.grid?.bgImageUrl
                        ? `Active: ${content.grid.bgImageUrl}`
                        : "Select one or multiple files at once. EPS motion backgrounds are converted automatically for smooth 3D playback."}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  <select
                    value={content.grid?.bgImageLayout || "tile"}
                    onChange={(e) => handleBgFieldChange("bgImageLayout", e.target.value)}
                    style={{
                      background: "#16161b",
                      color: "#fff",
                      border: "1px solid rgba(255,255,255,0.14)",
                      borderRadius: "9px",
                      padding: "8px 10px",
                      fontSize: "12.5px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    {BG_IMAGE_LAYOUTS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>

                  <select
                    value={content.grid?.bgImageBlendMode || "auto"}
                    onChange={(e) => handleBgFieldChange("bgImageBlendMode", e.target.value)}
                    style={{
                      background: "#16161b",
                      color: "#fff",
                      border: "1px solid rgba(255,255,255,0.14)",
                      borderRadius: "9px",
                      padding: "8px 10px",
                      fontSize: "12.5px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    {BG_IMAGE_BLEND_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>

                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      fontSize: "12.5px",
                      color: "#e5e5e5",
                      cursor: "pointer",
                      padding: "7px 10px",
                      borderRadius: "9px",
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(content.grid?.bgImageTint)}
                      onChange={(e) => handleBgFieldChange("bgImageTint", e.target.checked)}
                      style={{ accentColor: "#a855f7", cursor: "pointer" }}
                    />
                    Tint w/ Line Color
                  </label>

                  <input
                    ref={bgFileInputRef}
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml,.eps,application/postscript,application/eps,application/x-eps,image/x-eps"
                    onChange={handleBgMediaUpload}
                    style={{ display: "none" }}
                  />

                  <button
                    type="button"
                    onClick={() => bgFileInputRef.current?.click()}
                    disabled={uploadingBgPng}
                    style={{
                      background: "#a855f7",
                      color: "#fff",
                      border: "none",
                      borderRadius: "9px",
                      padding: "9px 14px",
                      fontSize: "12.5px",
                      fontWeight: "600",
                      cursor: uploadingBgPng ? "not-allowed" : "pointer",
                      opacity: uploadingBgPng ? 0.7 : 1,
                    }}
                  >
                    {uploadingBgPng ? "Uploading..." : "Upload Files (PNG / JPG / EPS)"}
                  </button>

                  {content.grid?.bgImageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setContent((prev) => ({
                          ...prev,
                          grid: {
                            ...(prev.grid || DEFAULT_GRID),
                            bgImageUrl: "",
                            bgPattern:
                              prev.grid?.bgPattern === "custom-png"
                                ? "topography"
                                : prev.grid?.bgPattern || "topography",
                          },
                        }));
                      }}
                      style={{
                        background: "rgba(239,68,68,0.14)",
                        color: "#fca5a5",
                        border: "1px solid rgba(239,68,68,0.28)",
                        borderRadius: "9px",
                        padding: "9px 12px",
                        fontSize: "12.5px",
                        fontWeight: "600",
                        cursor: "pointer",
                      }}
                    >
                      Clear Active
                    </button>
                  )}
                </div>
              </div>

              {/* Saved Background Media Library Grid */}
              {Array.isArray(content.grid?.bgImageLibrary) && content.grid.bgImageLibrary.length > 0 && (
                <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "14px" }}>
                  <div style={{ fontSize: "12px", fontWeight: "600", color: "#d4d4d8", marginBottom: "10px" }}>
                    Uploaded Background Library ({content.grid.bgImageLibrary.length}) — click any item to apply
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(128px, 1fr))",
                      gap: "10px",
                    }}
                  >
                    {content.grid.bgImageLibrary.map((item) => {
                      const isActive =
                        content.grid?.bgPattern === "custom-png" &&
                        content.grid?.bgImageUrl === item.url;
                      const isRawEps = String(item.url || "").toLowerCase().endsWith(".eps");
                      const extLabel = String(item.ext || "png").toUpperCase();
                      return (
                        <div
                          key={item.id || item.url}
                          style={{
                            position: "relative",
                            borderRadius: "10px",
                            overflow: "hidden",
                            border: isActive
                              ? "2px solid #a855f7"
                              : "1px solid rgba(255,255,255,0.1)",
                            background: "#18181b",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectBgLibraryItem(item)}
                            title={item.name}
                            style={{
                              width: "100%",
                              border: "none",
                              background: "transparent",
                              padding: 0,
                              cursor: "pointer",
                              display: "flex",
                              flexDirection: "column",
                              textAlign: "left",
                            }}
                          >
                            <div
                              style={{
                                width: "100%",
                                height: "82px",
                                backgroundImage:
                                  "linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%)",
                                backgroundSize: "12px 12px",
                                backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                position: "relative",
                              }}
                            >
                              {!isRawEps ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={item.url}
                                  alt={item.name}
                                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                />
                              ) : (
                                <span style={{ fontSize: "11px", fontWeight: "700", color: "#d4d4d8" }}>
                                  EPS File
                                </span>
                              )}
                              <span
                                style={{
                                  position: "absolute",
                                  left: "6px",
                                  bottom: "6px",
                                  fontSize: "9.5px",
                                  fontWeight: "700",
                                  padding: "2px 5px",
                                  borderRadius: "5px",
                                  background:
                                    extLabel === "EPS"
                                      ? "rgba(168,85,247,0.88)"
                                      : "rgba(0,0,0,0.72)",
                                  color: "#fff",
                                  letterSpacing: "0.03em",
                                }}
                              >
                                {extLabel === "EPS" ? "EPS • MOTION" : extLabel}
                              </span>
                            </div>
                            <div
                              style={{
                                padding: "6px 8px",
                                fontSize: "11px",
                                color: isActive ? "#e9d5ff" : "#d4d4d8",
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                fontWeight: isActive ? "700" : "500",
                              }}
                            >
                              {item.name}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveBgLibraryItem(item.url)}
                            aria-label={`Remove ${item.name}`}
                            title="Remove from library"
                            style={{
                              position: "absolute",
                              top: "5px",
                              right: "5px",
                              width: "22px",
                              height: "22px",
                              borderRadius: "999px",
                              border: "none",
                              background: "rgba(0,0,0,0.72)",
                              color: "#fca5a5",
                              fontSize: "13px",
                              lineHeight: 1,
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Branding: Brand Name (Spaced & Compact) & Logo (Light & Dark Mode) */}
          <div style={sectionStyle}>
            <div style={{ marginBottom: "18px" }}>
              <h3 style={{ ...sectionTitleStyle, margin: "0 0 6px" }}>
                Branding — Brand Name &amp; Logo (Site-Wide)
              </h3>
              <p style={{ fontSize: "13px", color: "#aaa", margin: 0, lineHeight: 1.5 }}>
                Change your brand names and logos once here to update the entire website automatically — header, footer, mobile menu, collection watermark, policies, privacy, FAQ, reviews, account, SEO metadata, and admin dashboard.
              </p>
            </div>

            {/* Live Brand Preview */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: "12px",
                marginBottom: "18px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "12px 14px",
                  borderRadius: "12px",
                  background: "#f4f2ee",
                  color: "#2c1a0e",
                  border: "1px solid rgba(59,35,20,0.14)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={content.header.logoUrl || "/logo.jpg"}
                  alt="Light branding preview"
                  style={{ width: "36px", height: "36px", borderRadius: "50%", objectFit: "cover", background: "#3b2314", flexShrink: 0 }}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: "12.5px", fontWeight: "700", letterSpacing: "0.08em", textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {content.header.brandFullName || DEFAULT_BRAND_NAME}
                  </div>
                  <div style={{ fontSize: "10.5px", color: "#6b5344" }}>
                    Light · {content.header.brandCompactName || DEFAULT_BRAND_NAME_COMPACT}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "12px 14px",
                  borderRadius: "12px",
                  background: "#0d0d11",
                  color: "#f5f5f4",
                  border: "1px solid rgba(255,255,255,0.14)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={content.header.darkLogoUrl || content.header.logoUrl || "/logo.jpg"}
                  alt="Dark branding preview"
                  style={{ width: "36px", height: "36px", borderRadius: "50%", objectFit: "cover", background: "#3b2314", flexShrink: 0 }}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: "12.5px", fontWeight: "700", letterSpacing: "0.08em", textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {content.header.brandFullName || DEFAULT_BRAND_NAME}
                  </div>
                  <div style={{ fontSize: "10.5px", color: "#d6b89c" }}>
                    Dark · {content.header.brandCompactName || DEFAULT_BRAND_NAME_COMPACT}
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Brand Name — Spaced (Display)</label>
                <input
                  type="text"
                  value={content.header.brandFullName ?? ""}
                  onChange={(e) => handleHeaderChange("brandFullName", e.target.value)}
                  placeholder="Handmade Best Seller"
                  style={inputStyle}
                />
                <span style={{ fontSize: "11px", color: "#888", marginTop: "4px" }}>
                  Replaces every spaced mention (header wordmark, watermark, descriptions).
                </span>
              </div>
              <div style={inputGroupStyle}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <label style={labelStyle}>Brand Name — Compact (Domain Style)</label>
                  <button
                    type="button"
                    onClick={() => {
                      const compact = String(content.header.brandFullName || DEFAULT_BRAND_NAME).replace(/\s+/g, "");
                      handleHeaderChange("brandCompactName", compact);
                    }}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#c084fc",
                      fontSize: "11px",
                      fontWeight: "600",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    Generate from spaced
                  </button>
                </div>
                <input
                  type="text"
                  value={content.header.brandCompactName ?? ""}
                  onChange={(e) => handleHeaderChange("brandCompactName", e.target.value)}
                  placeholder="HandmadeBestSeller"
                  style={inputStyle}
                />
                <span style={{ fontSize: "11px", color: "#888", marginTop: "4px" }}>
                  Replaces joined mentions (page titles, policy pages, footer copyright, account).
                </span>
              </div>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Tagline (e.g. Est. 2018)</label>
                <input type="text" value={content.header.tagline} onChange={(e) => handleHeaderChange("tagline", e.target.value)} style={inputStyle} />
              </div>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Quote text</label>
                <input type="text" value={content.header.quoteText} onChange={(e) => handleHeaderChange("quoteText", e.target.value)} style={inputStyle} />
              </div>

              {/* Light Mode Logo Card */}
              <div
                style={{
                  padding: "16px",
                  borderRadius: "14px",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                  <div>
                    <div style={{ fontSize: "13.5px", fontWeight: "700", color: "#fff" }}>
                      Light Mode Logo (Default)
                    </div>
                    <div style={{ fontSize: "11.5px", color: "#999", marginTop: "2px" }}>
                      Shown when storefront is in light theme
                    </div>
                  </div>
                  <input
                    ref={lightLogoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    style={{ display: "none" }}
                    onChange={(e) => handleLogoUpload("light", e)}
                  />
                  <button
                    type="button"
                    onClick={() => lightLogoInputRef.current?.click()}
                    disabled={uploadingLogoMode === "light"}
                    style={{
                      background: "rgba(168,85,247,0.22)",
                      border: "1px solid rgba(168,85,247,0.45)",
                      color: "#e9d5ff",
                      borderRadius: "9px",
                      padding: "7px 12px",
                      fontSize: "12px",
                      fontWeight: "600",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {uploadingLogoMode === "light" ? "Uploading..." : "Upload Logo"}
                  </button>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div
                    style={{
                      width: "64px",
                      height: "64px",
                      borderRadius: "12px",
                      background: "#f4f4f5",
                      border: "1px solid rgba(0,0,0,0.12)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "6px",
                      flexShrink: 0,
                      overflow: "hidden",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={content.header.logoUrl || "/logo.jpg"}
                      alt="Light logo preview"
                      style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                    />
                  </div>
                  <input
                    type="text"
                    value={content.header.logoUrl || ""}
                    onChange={(e) => handleHeaderChange("logoUrl", e.target.value)}
                    placeholder="/logo.jpg"
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* Dark Mode Logo Card */}
              <div
                style={{
                  padding: "16px",
                  borderRadius: "14px",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                  <div>
                    <div style={{ fontSize: "13.5px", fontWeight: "700", color: "#fff" }}>
                      Dark Mode Logo (Optional)
                    </div>
                    <div style={{ fontSize: "11.5px", color: "#999", marginTop: "2px" }}>
                      Shown on dark backgrounds (falls back to default if empty)
                    </div>
                  </div>
                  <input
                    ref={darkLogoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    style={{ display: "none" }}
                    onChange={(e) => handleLogoUpload("dark", e)}
                  />
                  <button
                    type="button"
                    onClick={() => darkLogoInputRef.current?.click()}
                    disabled={uploadingLogoMode === "dark"}
                    style={{
                      background: "rgba(168,85,247,0.22)",
                      border: "1px solid rgba(168,85,247,0.45)",
                      color: "#e9d5ff",
                      borderRadius: "9px",
                      padding: "7px 12px",
                      fontSize: "12px",
                      fontWeight: "600",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {uploadingLogoMode === "dark" ? "Uploading..." : "Upload Dark Logo"}
                  </button>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div
                    style={{
                      width: "64px",
                      height: "64px",
                      borderRadius: "12px",
                      background: "#0a0a0c",
                      border: "1px solid rgba(255,255,255,0.16)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "6px",
                      flexShrink: 0,
                      overflow: "hidden",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={content.header.darkLogoUrl || content.header.logoUrl || "/logo.jpg"}
                      alt="Dark logo preview"
                      style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                    />
                  </div>
                  <input
                    type="text"
                    value={content.header.darkLogoUrl || ""}
                    onChange={(e) => handleHeaderChange("darkLogoUrl", e.target.value)}
                    placeholder="Optional dark-mode logo URL (transparent PNG/SVG)"
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Theme, Languages & Currencies Controls */}
          {(() => {
            const prefs = sanitizePreferences(content.preferences);
            return (
              <div style={sectionStyle}>
                <h3 style={{ ...sectionTitleStyle, margin: "0 0 6px" }}>
                  Theme (Dark / Light), Languages &amp; Currencies
                </h3>
                <p style={{ fontSize: "13px", color: "#aaa", margin: "0 0 22px", lineHeight: 1.5 }}>
                  Control default appearance, enabled storefront languages (EN, FR, AR, ES, DE), supported currencies (USD, EUR, GBP, AED), and exchange rates relative to 1 USD.
                </p>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "18px" }}>
                  {/* Appearance / Dark Mode Card */}
                  <div
                    style={{
                      padding: "18px",
                      borderRadius: "14px",
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.08)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "14px",
                    }}
                  >
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#fff" }}>
                      Appearance &amp; Dark Mode
                    </div>
                    <div style={inputGroupStyle}>
                      <label style={labelStyle}>Default Storefront Theme</label>
                      <select
                        value={prefs.defaultTheme}
                        onChange={(e) => handlePreferenceChange("defaultTheme", e.target.value)}
                        style={inputStyle}
                      >
                        <option value="light">Light Mode (Default)</option>
                        <option value="dark">Dark Mode (Black Canvas)</option>
                        <option value="system">Auto (Match Visitor Device)</option>
                      </select>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: "#ddd", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={prefs.allowDarkMode}
                        onChange={(e) => handlePreferenceChange("allowDarkMode", e.target.checked)}
                        style={{ width: "17px", height: "17px", accentColor: "#a855f7", cursor: "pointer" }}
                      />
                      Allow visitors to switch between Light &amp; Dark mode
                    </label>
                  </div>

                  {/* Languages Card */}
                  <div
                    style={{
                      padding: "18px",
                      borderRadius: "14px",
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.08)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "14px",
                    }}
                  >
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#fff" }}>
                      Storefront Languages
                    </div>
                    <div style={inputGroupStyle}>
                      <label style={labelStyle}>Default Language</label>
                      <select
                        value={prefs.defaultLanguage}
                        onChange={(e) => handlePreferenceChange("defaultLanguage", e.target.value)}
                        style={inputStyle}
                      >
                        {SUPPORTED_LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.short} — {l.name} ({l.nativeName})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={inputGroupStyle}>
                      <label style={labelStyle}>Enabled Languages</label>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                        {SUPPORTED_LANGUAGES.map((l) => {
                          const active = prefs.enabledLanguages.includes(l.code);
                          return (
                            <button
                              key={l.code}
                              type="button"
                              onClick={() => togglePreferenceArrayItem("enabledLanguages", l.code)}
                              style={{
                                padding: "6px 11px",
                                borderRadius: "999px",
                                border: active
                                  ? "1px solid rgba(168,85,247,0.75)"
                                  : "1px solid rgba(255,255,255,0.12)",
                                background: active ? "rgba(168,85,247,0.22)" : "rgba(255,255,255,0.03)",
                                color: active ? "#f5f3ff" : "#888",
                                fontSize: "12px",
                                fontWeight: "600",
                                cursor: "pointer",
                              }}
                            >
                              {l.short} · {l.nativeName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: "#ddd", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={prefs.allowLanguageSwitch}
                        onChange={(e) => handlePreferenceChange("allowLanguageSwitch", e.target.checked)}
                        style={{ width: "17px", height: "17px", accentColor: "#a855f7", cursor: "pointer" }}
                      />
                      Show language switcher in storefront menu
                    </label>
                  </div>

                  {/* Currencies Card */}
                  <div
                    style={{
                      padding: "18px",
                      borderRadius: "14px",
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.08)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "14px",
                    }}
                  >
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#fff" }}>
                      Currencies &amp; Exchange Rates
                    </div>
                    <div style={inputGroupStyle}>
                      <label style={labelStyle}>Default Storefront Currency</label>
                      <select
                        value={prefs.defaultCurrency}
                        onChange={(e) => handlePreferenceChange("defaultCurrency", e.target.value)}
                        style={inputStyle}
                      >
                        {SUPPORTED_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} ({c.symbol.trim()}) — {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={inputGroupStyle}>
                      <label style={labelStyle}>Enabled Currencies</label>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                        {SUPPORTED_CURRENCIES.map((c) => {
                          const active = prefs.enabledCurrencies.includes(c.code);
                          return (
                            <button
                              key={c.code}
                              type="button"
                              onClick={() => togglePreferenceArrayItem("enabledCurrencies", c.code)}
                              style={{
                                padding: "6px 11px",
                                borderRadius: "999px",
                                border: active
                                  ? "1px solid rgba(168,85,247,0.75)"
                                  : "1px solid rgba(255,255,255,0.12)",
                                background: active ? "rgba(168,85,247,0.22)" : "rgba(255,255,255,0.03)",
                                color: active ? "#f5f3ff" : "#888",
                                fontSize: "12px",
                                fontWeight: "600",
                                cursor: "pointer",
                              }}
                            >
                              {c.code} ({c.symbol.trim()})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                      {["EUR", "GBP", "AED"].map((code) => (
                        <div key={code} style={inputGroupStyle}>
                          <label style={{ ...labelStyle, fontSize: "11px" }}>1 USD → {code}</label>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={prefs.currencyRates?.[code] ?? ""}
                            onChange={(e) => handleCurrencyRateChange(code, e.target.value)}
                            style={{ ...inputStyle, padding: "8px 10px", fontSize: "13px" }}
                          />
                        </div>
                      ))}
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: "#ddd", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={prefs.allowCurrencySwitch}
                        onChange={(e) => handlePreferenceChange("allowCurrencySwitch", e.target.checked)}
                        style={{ width: "17px", height: "17px", accentColor: "#a855f7", cursor: "pointer" }}
                      />
                      Show currency switcher in storefront menu
                    </label>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Buttons CMS Editor */}
          <div style={sectionStyle}>
            <h3 style={sectionTitleStyle}>Button Labels</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Buy Now Button Label</label>
                <input type="text" value={content.buttons.buyNow} onChange={(e) => handleButtonsChange("buyNow", e.target.value)} style={inputStyle} />
              </div>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Wholesale Button Label</label>
                <input type="text" value={content.buttons.wholesale || ""} onChange={(e) => handleButtonsChange("wholesale", e.target.value)} style={inputStyle} />
              </div>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Description Button Label</label>
                <input type="text" value={content.buttons.description} onChange={(e) => handleButtonsChange("description", e.target.value)} style={inputStyle} />
              </div>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Gallery Button Label</label>
                <input type="text" value={content.buttons.gallery} onChange={(e) => handleButtonsChange("gallery", e.target.value)} style={inputStyle} />
              </div>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Contact Us Button Label</label>
                <input type="text" value={content.buttons.contact} onChange={(e) => handleButtonsChange("contact", e.target.value)} style={inputStyle} />
              </div>
            </div>
          </div>

          {/* Wholesale Minimum Order & Rules */}
          <div style={sectionStyle}>
            <h3 style={sectionTitleStyle}>Wholesale Minimum Order &amp; Rules</h3>
            <p style={{ fontSize: "13px", color: "#aaa", margin: "-12px 0 18px", lineHeight: 1.5 }}>
              Control the minimum order (calculated at wholesale price — 50% off retail) required for wholesale buyers. Regular retail buyers always have no minimum order (1 unit at market price).
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px", maxWidth: "560px" }}>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Wholesale Minimum Order ($ USD)</label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  step="1"
                  value={content.wholesale?.minOrder ?? 100}
                  onChange={(e) => handleWholesaleChange("minOrder", e.target.value)}
                  style={inputStyle}
                />
                <span style={{ fontSize: "11px", color: "#777" }}>
                  Default: $100 at wholesale price (50% off).
                </span>
              </div>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Standard Wholesale Minimum ($ USD)</label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  step="1"
                  value={content.wholesale?.standardMinOrder ?? 100}
                  onChange={(e) => handleWholesaleChange("standardMinOrder", e.target.value)}
                  style={inputStyle}
                />
                <span style={{ fontSize: "11px", color: "#777" }}>
                  Applied after welcome period (default: $100).
                </span>
              </div>
            </div>

            <div
              style={{
                marginTop: "18px",
                padding: "14px 16px",
                borderRadius: "12px",
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.09)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <label
                htmlFor="show-faire-link-toggle"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  cursor: "pointer",
                  fontSize: "13.5px",
                  fontWeight: "600",
                  color: "#fff",
                }}
              >
                <input
                  id="show-faire-link-toggle"
                  type="checkbox"
                  checked={Boolean(content.wholesale?.showFaireLink)}
                  onChange={(e) => handleWholesaleChange("showFaireLink", e.target.checked)}
                  style={{ width: "18px", height: "18px", accentColor: "#a855f7", cursor: "pointer" }}
                />
                <span>Show Faire redirection link</span>
              </label>
              <span
                style={{
                  fontSize: "11.5px",
                  fontWeight: "600",
                  padding: "4px 10px",
                  borderRadius: "999px",
                  background: content.wholesale?.showFaireLink
                    ? "rgba(34,197,94,0.16)"
                    : "rgba(255,255,255,0.07)",
                  color: content.wholesale?.showFaireLink ? "#4ade80" : "#a1a1aa",
                }}
              >
                {content.wholesale?.showFaireLink ? "Enabled" : "Disabled (Default)"}
              </span>
              <div style={{ width: "100%", fontSize: "12px", color: "#9ca3af", lineHeight: 1.45 }}>
                Disabled by default. When enabled, the external Faire wholesale redirect button appears on product action bars for products that have a Faire URL.
              </div>
            </div>
          </div>

          {/* Stripe Config CMS Editor */}
          <div style={sectionStyle}>
            <h3 style={sectionTitleStyle}>Stripe Payments Configuration</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <input
                  type="checkbox"
                  id="stripe-enabled"
                  checked={content.stripe.enabled}
                  onChange={(e) => handleStripeChange("enabled", e.target.checked)}
                  style={{ width: "18px", height: "18px", accentColor: "#a855f7", cursor: "pointer" }}
                />
                <label htmlFor="stripe-enabled" style={{ fontSize: "14px", fontWeight: "600", color: "#fff", cursor: "pointer" }}>
                  Enable Stripe checkout button for active purchases
                </label>
              </div>
              <p style={{ fontSize: "13px", color: "#aaa", margin: "0 0 10px" }}>
                When checked, clicking on &ldquo;Buy Now&rdquo; triggers a secure Checkout session redirecting the customer to Stripe hosted payment gateway.
              </p>

              <div style={{ ...inputGroupStyle, maxWidth: "240px" }}>
                <label style={labelStyle}>Fallback Billing Currency</label>
                <select value={content.stripe.currency} onChange={(e) => handleStripeChange("currency", e.target.value)} style={inputStyle}>
                  <option value="usd">USD ($)</option>
                  <option value="eur">EUR (€)</option>
                  <option value="gbp">GBP (£)</option>
                  <option value="aed">AED (UAE Dirham)</option>
                  <option value="mad">MAD (DH)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Categories / Collections CMS Editor */}
          <div style={sectionStyle}>
            <h3 style={sectionTitleStyle}>Categories / Collections</h3>
            <p style={{ fontSize: "13px", color: "#aaa", margin: "-12px 0 18px" }}>
              Add, rename, or remove categories shown in the storefront tabs and product editor. Click &ldquo;Save Website Changes&rdquo; to apply.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
              {(content.collections || []).map((cat, idx) => (
                <div key={idx} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: "10px", alignItems: "center" }}>
                  <input
                    type="text"
                    value={cat.name || ""}
                    onChange={(e) => handleCategoryChange(idx, "name", e.target.value)}
                    placeholder="Display Name (e.g. Leather Poufs)"
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    value={cat.brand || ""}
                    onChange={(e) => handleCategoryChange(idx, "brand", e.target.value)}
                    placeholder="Brand Key (e.g. Moroccan Poufs)"
                    disabled={cat.brand === "all"}
                    style={inputStyle}
                  />
                  <button
                    type="button"
                    disabled={cat.brand === "all"}
                    onClick={() => handleRemoveCategory(idx)}
                    style={{
                      background: cat.brand === "all" ? "rgba(255,255,255,0.03)" : "rgba(239,68,68,0.12)",
                      border: "none",
                      color: cat.brand === "all" ? "#555" : "#f87171",
                      borderRadius: "10px",
                      padding: "10px 14px",
                      cursor: cat.brand === "all" ? "not-allowed" : "pointer",
                      fontSize: "12.5px",
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: "10px", alignItems: "center", paddingTop: "12px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New Category Name (e.g. Rugs & Carpets)"
                style={inputStyle}
              />
              <input
                type="text"
                value={newCatBrand}
                onChange={(e) => setNewCatBrand(e.target.value)}
                placeholder="Brand Key (optional)"
                style={inputStyle}
              />
              <button
                type="button"
                onClick={handleAddCategory}
                style={{
                  background: "#a855f7",
                  border: "none",
                  color: "#fff",
                  borderRadius: "10px",
                  padding: "10px 16px",
                  fontSize: "13px",
                  fontWeight: "600",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                + Add Category
              </button>
            </div>
          </div>

          {/* Custom Header Code (<head> Tags & Tracking Scripts) */}
          <div style={sectionStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap", marginBottom: "14px" }}>
              <div>
                <h3 style={{ ...sectionTitleStyle, margin: "0 0 6px" }}>
                  Custom Header Tags &amp; Tracking Scripts (&lt;head&gt;)
                </h3>
                <p style={{ fontSize: "13px", color: "#aaa", margin: 0, maxWidth: "740px", lineHeight: 1.5 }}>
                  Paste any HTML tags you want injected inside the storefront <code style={{ color: "#e9d5ff" }}>&lt;head&gt;</code> — such as Google Shopping / Merchant Center verification <code style={{ color: "#e9d5ff" }}>&lt;meta&gt;</code> tags, Microsoft Clarity script, Google Analytics / Tag Manager, Meta Pixel, or custom <code style={{ color: "#e9d5ff" }}>&lt;link&gt;</code> tags.
                </p>
              </div>
              {content.customHeadHtml && (
                <button
                  type="button"
                  onClick={() => setContent((prev) => ({ ...prev, customHeadHtml: "" }))}
                  style={{
                    background: "rgba(239,68,68,0.12)",
                    border: "1px solid rgba(239,68,68,0.28)",
                    color: "#fca5a5",
                    borderRadius: "9px",
                    padding: "7px 12px",
                    fontSize: "12px",
                    fontWeight: "600",
                    cursor: "pointer",
                  }}
                >
                  Clear Header Code
                </button>
              )}
            </div>

            <div style={inputGroupStyle}>
              <label style={labelStyle}>
                HTML &lt;head&gt; Snippet (rendered in SSR HTML &amp; executed on storefront pages)
              </label>
              <textarea
                rows={7}
                spellCheck={false}
                value={content.customHeadHtml || ""}
                onChange={(e) =>
                  setContent((prev) => ({ ...prev, customHeadHtml: e.target.value }))
                }
                placeholder={`<!-- Example: Google Shopping / Search Console Verification -->\n<meta name="google-site-verification" content="YOUR_VERIFICATION_CODE" />\n\n<!-- Example: Microsoft Clarity -->\n<script type="text/javascript">\n  (function(c,l,a,r,i,t,y){...})(window, document, "clarity", "script", "YOUR_ID");\n</script>`}
                style={{
                  ...inputStyle,
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  fontSize: "12.5px",
                  lineHeight: 1.55,
                  minHeight: "170px",
                  resize: "vertical",
                }}
              />
              <span style={{ fontSize: "11.5px", color: "#888" }}>
                Supports &lt;meta&gt;, &lt;link&gt;, &lt;script&gt; (inline or src), &lt;style&gt;, and &lt;noscript&gt;. Click &ldquo;Save Website Changes&rdquo; above to publish live.
              </span>
            </div>
          </div>

          {/* Footer CMS Editor */}
          <div style={sectionStyle}>
            <h3 style={sectionTitleStyle}>Footer Configuration</h3>
            <div style={inputGroupStyle}>
              <label style={labelStyle}>Copyright Line</label>
              <input type="text" value={content.footer.copyright} onChange={(e) => handleFooterChange("copyright", e.target.value)} style={inputStyle} />
            </div>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
}

const sectionStyle = {
  background: "rgba(255,255,255,0.02)",
  border: "1px solid rgba(255,255,255,0.06)",
  borderRadius: "20px",
  padding: "32px",
};

const sectionTitleStyle = {
  fontSize: "18px",
  fontWeight: "600",
  color: "#fff",
  margin: "0 0 20px 0",
};

const inputGroupStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
};

const labelStyle = {
  fontSize: "12px",
  color: "#aaa",
  fontWeight: "500",
};

const inputStyle = {
  background: "rgba(255,255,255,0.03)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "10px",
  padding: "10px 14px",
  color: "#fff",
  fontSize: "14px",
  outline: "none",
  width: "100%",
  boxSizing: "border-box",
};