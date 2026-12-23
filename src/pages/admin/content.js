// src/pages/admin/content.js
import Head from "next/head";
import Link from "next/link";
import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";

const DEFAULT_GRID = { itemSize: 2.5, gap: 0.55, gridCols: 10, titleFontSize: 1.35, priceFontSize: 1.35 };

export default function AdminContent() {
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState({
    header: { brandName: "", brandSuffix: "", tagline: "", quoteText: "", logoUrl: "/logo.jpg" },
    buttons: { buyNow: "", wholesale: "", description: "", gallery: "", contact: "" },
    collections: [],
    grid: DEFAULT_GRID,
    footer: { copyright: "", links: [] },
    stripe: { enabled: false, currency: "usd" },
  });
  const [newCatName, setNewCatName] = useState("");
  const [newCatBrand, setNewCatBrand] = useState("");

  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/content", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setContent({
          ...data,
          header: data.header || { brandName: "", brandSuffix: "", tagline: "", quoteText: "", logoUrl: "/logo.jpg" },
          buttons: data.buttons || { buyNow: "", wholesale: "", description: "", gallery: "", contact: "" },
          collections: Array.isArray(data.collections) ? data.collections : [],
          grid: { ...DEFAULT_GRID, ...(data.grid || {}) },
          footer: data.footer || { copyright: "", links: [] },
          stripe: data.stripe || { enabled: false, currency: "usd" },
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

          {/* Header CMS Editor */}
          <div style={sectionStyle}>
            <h3 style={sectionTitleStyle}>Header Configuration</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Brand First Name</label>
                <input type="text" value={content.header.brandName} onChange={(e) => handleHeaderChange("brandName", e.target.value)} style={inputStyle} />
              </div>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Brand Suffix Name</label>
                <input type="text" value={content.header.brandSuffix} onChange={(e) => handleHeaderChange("brandSuffix", e.target.value)} style={inputStyle} />
              </div>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Tagline (e.g. Est. 2026)</label>
                <input type="text" value={content.header.tagline} onChange={(e) => handleHeaderChange("tagline", e.target.value)} style={inputStyle} />
              </div>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>Quote text</label>
                <input type="text" value={content.header.quoteText} onChange={(e) => handleHeaderChange("quoteText", e.target.value)} style={inputStyle} />
              </div>
              <div style={{ ...inputGroupStyle, gridColumn: "1 / -1" }}>
                <label style={labelStyle}>Logo URL</label>
                <input type="text" value={content.header.logoUrl || "/logo.jpg"} onChange={(e) => handleHeaderChange("logoUrl", e.target.value)} style={inputStyle} />
              </div>
            </div>
          </div>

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
                <label style={labelStyle}>Billing Currency</label>
                <select value={content.stripe.currency} onChange={(e) => handleStripeChange("currency", e.target.value)} style={inputStyle}>
                  <option value="usd">USD ($)</option>
                  <option value="eur">EUR (€)</option>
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