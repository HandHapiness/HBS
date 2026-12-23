// src/pages/admin/products.jsx
import Head from "next/head";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/admin/AdminLayout";
import {
  buildSizesWithStepPrices,
  extractVariationsFromProduct,
  getProductVariations,
  getSizeAbbr,
  normalizeColorHex,
  formatSizesLine,
} from "@/lib/productVariations";

export default function AdminProducts() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'active' | 'draft'
  const [sortBy, setSortBy] = useState("newest_listed");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Selection states for Shopify-style Bulk Edits
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  // Form modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editIndex, setEditIndex] = useState(null);

  // Form fields
  const [title, setTitle] = useState("");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState("active");
  const [imageUrl, setImageUrl] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [brand, setBrand] = useState("Moroccan Footwear");
  const [primaryColor, setPrimaryColor] = useState("other");
  const [primaryColorHex, setPrimaryColorHex] = useState("#888888");
  const [description, setDescription] = useState("");
  const [gallery, setGallery] = useState([]);
  const [galleryUrlInput, setGalleryUrlInput] = useState("");
  const [detailsEntries, setDetailsEntries] = useState([]);
  const [sizesEntries, setSizesEntries] = useState([]);
  const [colorsEntries, setColorsEntries] = useState([]);
  const [hasPersonalization, setHasPersonalization] = useState(false);
  const [personalizationPrompt, setPersonalizationPrompt] = useState("");
  const [gmcEnabled, setGmcEnabled] = useState(false);
  const [socialPosting, setSocialPosting] = useState("");
  const [categories, setCategories] = useState([
    { name: "Footwear", brand: "Moroccan Footwear" },
    { name: "Bags & Backpacks", brand: "Moroccan Bags" },
    { name: "Baskets & Decor", brand: "Moroccan Home" },
  ]);

  // Bulk CSV/XLSX upload states
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkFile, setBulkFile] = useState(null);
  const [bulkMode, setBulkMode] = useState("upsert");
  const [bulkPreview, setBulkPreview] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkError, setBulkError] = useState("");
  const [bulkSuccess, setBulkSuccess] = useState("");

  // Upload & table states
  const [uploadingMain, setUploadingMain] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const [confirmDeleteIdx, setConfirmDeleteIdx] = useState(null);
  const [deletingIdx, setDeletingIdx] = useState(null);
  const [togglingStatusIdx, setTogglingStatusIdx] = useState(null);
  const [togglingGmcIdx, setTogglingGmcIdx] = useState(null);
  const [tableNotice, setTableNotice] = useState("");
  const [tableError, setTableError] = useState("");

  const fetchProducts = () => {
    const token = localStorage.getItem("admin_token");
    if (!token) return;

    fetch("/api/admin/products", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((data) => {
        setProducts(Array.isArray(data) ? data : []);
        setSelectedIndices([]);
        setConfirmBulkDelete(false);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to fetch products:", err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchProducts();
    fetch("/api/admin/content")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.collections)) {
          const valid = data.collections.filter((c) => c.brand && c.brand !== "all");
          if (valid.length > 0) setCategories(valid);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (router.isReady && router.query.bulk === "1") {
      Promise.resolve().then(() => setIsBulkModalOpen(true));
    }
  }, [router.isReady, router.query.bulk]);

  const openAddModal = () => {
    setEditIndex(null);
    setTitle("");
    setSku("");
    setPrice("");
    setStatus("active");
    setImageUrl("");
    setProductUrl("");
    setBrand("Moroccan Footwear");
    setPrimaryColor("other");
    setPrimaryColorHex("#888888");
    setDescription("");
    setGallery([]);
    setGalleryUrlInput("");
    setDetailsEntries([]);
    setSizesEntries([]);
    setColorsEntries([]);
    setHasPersonalization(false);
    setPersonalizationPrompt("");
    setGmcEnabled(false);
    setFormError("");
    setFormSuccess("");
    setIsModalOpen(true);
  };

  const openEditModal = (index, product) => {
    setEditIndex(index);
    setTitle(product.title || "");
    setSku(product.sku || "");
    setPrice(product.price || "");
    setStatus(product.status === "draft" ? "draft" : "active");
    setImageUrl(product.image_url || "");
    setProductUrl(product.product_url || "");
    setBrand(product.brand || "Moroccan Footwear");
    setPrimaryColor(product.primary_color || "other");
    setPrimaryColorHex(product.primary_color_hex || "#888888");
    setDescription(product.description || "");
    setGallery(Array.isArray(product.gallery) ? product.gallery : []);
    setGalleryUrlInput("");
    setDetailsEntries(
      product.details && typeof product.details === "object"
        ? Object.entries(product.details).map(([key, value]) => ({ key, value: String(value ?? "") }))
        : []
    );
    const v = getProductVariations(product);
    setSizesEntries(v.sizes.map((s) => ({ label: s.label || s.abbr || "", abbr: s.abbr || "", price: s.price || "" })));
    setColorsEntries(v.colors.map((c) => ({ name: c.name || "", hex: c.hex || normalizeColorHex(c.name) })));
    setHasPersonalization(Boolean(v.hasPersonalization));
    setPersonalizationPrompt(v.personalizationPrompt || "");
    setGmcEnabled(product.gmcEnabled === true);
    setFormError("");
    setFormSuccess("");
    setIsModalOpen(true);
  };

  const openBulkModal = () => {
    setBulkFile(null);
    setBulkMode("upsert");
    setBulkPreview(null);
    setBulkError("");
    setBulkSuccess("");
    setIsBulkModalOpen(true);
  };

  const handleBulkFileChange = async (e) => {
    const file = e.target.files?.[0];
    setBulkError("");
    setBulkSuccess("");
    setBulkPreview(null);
    if (!file) {
      setBulkFile(null);
      return;
    }
    setBulkFile(file);
    setBulkLoading(true);
    try {
      const token = localStorage.getItem("admin_token");
      const formData = new FormData();
      formData.append("file", file);
      formData.append("dryRun", "true");
      formData.append("mode", bulkMode);

      const res = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to parse file");
      setBulkPreview(data);
    } catch (err) {
      setBulkError(err.message);
    } finally {
      setBulkLoading(false);
    }
  };

  const handleBulkImport = async () => {
    if (!bulkFile) return;
    setBulkError("");
    setBulkSuccess("");
    setBulkImporting(true);
    try {
      const token = localStorage.getItem("admin_token");
      const formData = new FormData();
      formData.append("file", bulkFile);
      formData.append("mode", bulkMode);

      const res = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Bulk import failed");
      setBulkSuccess(
        `Imported ${data.totalParsed} products (${data.added} added, ${data.updated} updated). Catalog now has ${data.totalProducts} products.`
      );
      fetchProducts();
    } catch (err) {
      setBulkError(err.message);
    } finally {
      setBulkImporting(false);
    }
  };

  const downloadCsvTemplate = () => {
    const headers = [
      "title",
      "sku",
      "price",
      "description",
      "main_image",
      "gallery_images",
      "category",
      "product_url",
      "primary_color",
      "primary_color_hex",
      "size",
      "option 1 name",
      "option 1 value",
    ];
    const sampleRow = [
      "Handmade Leather Sandal - Tan",
      "HBS-001",
      "$79",
      "100% handmade Moroccan leather sandal. Available sizes: Small, Medium, Large.",
      "https://example.com/images/main.jpg",
      "https://example.com/images/g1.jpg|https://example.com/images/g2.jpg",
      "Moroccan Footwear",
      "https://example.com/product/hbs-001",
      "brown",
      "#8b5a2b",
      "Large",
      "Color",
      "Brown, Black, Tan",
    ];
    const csvCell = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const csv = [headers.join(","), sampleRow.map(csvCell).join(",")].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "handmadebestseller-products-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImageUpload = async (e, isGallery = false) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const token = localStorage.getItem("admin_token");
    if (isGallery) setUploadingGallery(true);
    else setUploadingMain(true);

    try {
      const uploadedUrls = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append("image", file);
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Upload failed");
        uploadedUrls.push(data.url);
      }

      if (isGallery) {
        setGallery((prev) => [...prev, ...uploadedUrls]);
      } else if (uploadedUrls[0]) {
        setImageUrl(uploadedUrls[0]);
      }
    } catch (err) {
      alert("Upload failed: " + err.message);
    } finally {
      setUploadingGallery(false);
      setUploadingMain(false);
      e.target.value = "";
    }
  };

  const addGalleryUrl = () => {
    const trimmed = galleryUrlInput.trim();
    if (!trimmed) return;
    setGallery((prev) => [...prev, trimmed]);
    setGalleryUrlInput("");
  };

  const moveGalleryItem = (idx, dir) => {
    setGallery((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const setGalleryAsMain = (idx) => {
    setGallery((prev) => {
      const chosen = prev[idx];
      if (!chosen) return prev;
      const rest = prev.filter((_, i) => i !== idx);
      if (imageUrl) rest.unshift(imageUrl);
      setImageUrl(chosen);
      return rest;
    });
  };

  const removeFromGallery = (urlIdx) => {
    setGallery((prev) => prev.filter((_, idx) => idx !== urlIdx));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!title || !price || !imageUrl) {
      setFormError("Title, price and product main image are required");
      return;
    }

    const token = localStorage.getItem("admin_token");
    const detailsObj = {};
    for (const entry of detailsEntries) {
      const k = entry.key.trim();
      if (k) detailsObj[k] = entry.value.trim();
    }
    const cleanSizes = sizesEntries
      .map((s) => ({
        label: String(s.label || "").trim(),
        abbr: String(s.abbr || "").trim() || getSizeAbbr(s.label),
        price: String(s.price || "").trim(),
      }))
      .filter((s) => s.label);
    const cleanColors = colorsEntries
      .map((c) => {
        const name = String(c.name || "").trim();
        return {
          name,
          hex: c.hex && /^#[0-9a-f]{3,6}$/i.test(c.hex) ? c.hex : normalizeColorHex(name),
        };
      })
      .filter((c) => c.name);
    const variationsPayload = {
      sizes: cleanSizes,
      colors: cleanColors,
      hasPersonalization: Boolean(hasPersonalization),
      personalizationPrompt: String(personalizationPrompt || "").trim(),
    };

    const body = {
      product: {
        title,
        sku,
        price,
        status,
        image_url: imageUrl,
        product_url: productUrl,
        brand,
        primary_color: primaryColor,
        primary_color_hex: primaryColorHex,
        description,
        gallery,
        gmcEnabled: Boolean(gmcEnabled),
        variations: variationsPayload,
        ...(detailsEntries.length > 0 ? { details: detailsObj } : {}),
      },
    };

    if (editIndex !== null) {
      body.index = editIndex;
    }

    try {
      const method = editIndex !== null ? "PUT" : "POST";
      const res = await fetch("/api/admin/products", {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save product");

      setFormSuccess(editIndex !== null ? "Product updated successfully!" : "Product created successfully!");
      fetchProducts();
      setTimeout(() => setIsModalOpen(false), 700);
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleDelete = async (index, product) => {
    const token = localStorage.getItem("admin_token");
    setDeletingIdx(index);
    setTableError("");
    setTableNotice("");

    try {
      const params = new URLSearchParams({ index: String(index) });
      if (product?.id) params.set("id", product.id);
      if (product?.sku) params.set("sku", product.sku);
      if (product?.title) params.set("title", product.title);

      const res = await fetch(`/api/admin/products?${params.toString()}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to delete product");

      setConfirmDeleteIdx(null);
      setTableNotice(`Deleted "${product?.title || "product"}" successfully.`);
      fetchProducts();
    } catch (err) {
      setTableError("Delete failed: " + err.message);
    } finally {
      setDeletingIdx(null);
    }
  };

  const handleQuickStatusToggle = async (index, product) => {
    const token = localStorage.getItem("admin_token");
    const nextAction = product.status === "draft" ? "publish" : "draft";
    setTogglingStatusIdx(index);
    setTableError("");
    setTableNotice("");

    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: nextAction,
          items: [{ index, id: product.id, sku: product.sku, title: product.title }],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Status update failed");

      setTableNotice(
        `"${product.title}" is now ${nextAction === "publish" ? "Active (Published)" : "Draft (Unpublished)"}.`
      );
      fetchProducts();
    } catch (err) {
      setTableError(err.message);
    } finally {
      setTogglingStatusIdx(null);
    }
  };

  const handleQuickGmcToggle = async (index, product) => {
    const token = localStorage.getItem("admin_token");
    const isCurrentlyOn = product.gmcEnabled === true;
    const nextAction = isCurrentlyOn ? "gmc_off" : "gmc_on";
    setTogglingGmcIdx(index);
    setTableError("");
    setTableNotice("");

    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: nextAction,
          items: [{ index, id: product.id, sku: product.sku, title: product.title }],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "GMC feed update failed");

      setTableNotice(
        `"${product.title}" ${nextAction === "gmc_on" ? "added to" : "removed from"} GMC XML feed.`
      );
      fetchProducts();
    } catch (err) {
      setTableError(err.message);
    } finally {
      setTogglingGmcIdx(null);
    }
  };

  // Shopify-style Bulk Action (delete | publish | draft)
  const handleBulkAction = async (action) => {
    if (selectedIndices.length === 0) return;
    const token = localStorage.getItem("admin_token");
    setBulkActionLoading(true);
    setTableError("");
    setTableNotice("");

    const items = selectedIndices
      .map((idx) => {
        const p = products[idx];
        return p ? { index: idx, id: p.id, sku: p.sku, title: p.title } : null;
      })
      .filter(Boolean);

    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, items }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Bulk action failed");

      const actionLabel =
        action === "delete"
          ? "deleted"
          : action === "publish"
          ? "published (set to Active)"
          : action === "draft"
          ? "set as Draft (unpublished)"
          : action === "gmc_on"
          ? "enabled in GMC feed"
          : "removed from GMC feed";
      setTableNotice(`${data.affected} product(s) ${actionLabel} successfully.`);
      fetchProducts();
    } catch (err) {
      setTableError("Bulk action failed: " + err.message);
    } finally {
      setBulkActionLoading(false);
    }
  };

  const parsePriceValue = (raw) => {
    const num = parseFloat(String(raw || "").replace(/[^0-9.,-]/g, "").replace(",", "."));
    return isNaN(num) ? 0 : num;
  };

  const toTimestamp = (value) => {
    if (!value) return null;
    const ms = Date.parse(value);
    return isNaN(ms) ? null : ms;
  };

  const formatShortDate = (value) => {
    const ms = toTimestamp(value);
    if (ms === null) return null;
    return new Date(ms).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const { activeCount, draftCount, gmcOnCount, gmcOffCount } = useMemo(() => {
    let active = 0;
    let draft = 0;
    let gmcOn = 0;
    let gmcOff = 0;
    for (const p of products) {
      if (p.status === "draft") draft++;
      else active++;
      if (p.gmcEnabled === true) gmcOn++;
      else gmcOff++;
    }
    return { activeCount: active, draftCount: draft, gmcOnCount: gmcOn, gmcOffCount: gmcOff };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.toLowerCase();
    return products
      .map((product, originalIndex) => ({ product, originalIndex }))
      .filter(({ product: p }) => {
        if (statusFilter === "active" && p.status === "draft") return false;
        if (statusFilter === "draft" && p.status !== "draft") return false;
        if (statusFilter === "gmc_on" && p.gmcEnabled !== true) return false;
        if (statusFilter === "gmc_off" && p.gmcEnabled === true) return false;
        if (!q) return true;
        return (
          (p.title || "").toLowerCase().includes(q) ||
          (p.brand || "").toLowerCase().includes(q) ||
          (p.sku || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "default") return a.originalIndex - b.originalIndex;
        if (sortBy === "title_asc") return (a.product.title || "").localeCompare(b.product.title || "");
        if (sortBy === "title_desc") return (b.product.title || "").localeCompare(a.product.title || "");
        if (sortBy === "price_asc") return parsePriceValue(a.product.price) - parsePriceValue(b.product.price);
        if (sortBy === "price_desc") return parsePriceValue(b.product.price) - parsePriceValue(a.product.price);

        if (sortBy === "newest_listed" || sortBy === "oldest_listed") {
          const aTime = toTimestamp(a.product.createdAt);
          const bTime = toTimestamp(b.product.createdAt);
          let cmp = 0;
          if (aTime !== null && bTime !== null && aTime !== bTime) cmp = aTime - bTime;
          else if (aTime !== null && bTime === null) cmp = 1;
          else if (aTime === null && bTime !== null) cmp = -1;
          else cmp = a.originalIndex - b.originalIndex;
          return sortBy === "newest_listed" ? -cmp : cmp;
        }

        if (sortBy === "newest_modified" || sortBy === "oldest_modified") {
          const aTime = toTimestamp(a.product.updatedAt || a.product.createdAt);
          const bTime = toTimestamp(b.product.updatedAt || b.product.createdAt);
          let cmp = 0;
          if (aTime !== null && bTime !== null && aTime !== bTime) cmp = aTime - bTime;
          else if (aTime !== null && bTime === null) cmp = 1;
          else if (aTime === null && bTime !== null) cmp = -1;
          else cmp = a.originalIndex - b.originalIndex;
          return sortBy === "newest_modified" ? -cmp : cmp;
        }

        return a.originalIndex - b.originalIndex;
      });
  }, [products, statusFilter, search, sortBy]);

  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = useMemo(() => {
    if (pageSize === 0) return filteredProducts;
    const start = (safePage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, pageSize, safePage]);

  const visibleIndices = useMemo(() => paginatedProducts.map((item) => item.originalIndex), [paginatedProducts]);
  const allVisibleSelected =
    visibleIndices.length > 0 && visibleIndices.every((idx) => selectedIndices.includes(idx));
  const someVisibleSelected =
    visibleIndices.some((idx) => selectedIndices.includes(idx)) && !allVisibleSelected;

  const toggleSelectAllVisible = () => {
    setConfirmBulkDelete(false);
    if (allVisibleSelected) {
      setSelectedIndices((prev) => prev.filter((idx) => !visibleIndices.includes(idx)));
    } else {
      setSelectedIndices((prev) => Array.from(new Set([...prev, ...visibleIndices])));
    }
  };

  const toggleSelectRow = (originalIndex) => {
    setConfirmBulkDelete(false);
    setSelectedIndices((prev) =>
      prev.includes(originalIndex)
        ? prev.filter((i) => i !== originalIndex)
        : [...prev, originalIndex]
    );
  };

  return (
    <AdminLayout>
      <Head>
        <title>Manage Products - handmadebestseller</title>
      </Head>

      <div style={{ display: "flex", flexDirection: "column", gap: "20px", paddingBottom: selectedIndices.length > 0 ? "80px" : "0" }}>
        {/* Header section */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h1 style={{ fontSize: "28px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>
              Products Manager
            </h1>
            <p style={{ fontSize: "14px", color: "#aaa", margin: 0 }}>
              Add, update, bulk edit status (Active / Draft), bulk upload CSV/XLSX, or delete products.
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button onClick={openBulkModal} style={{
              background: "rgba(255,255,255,0.06)",
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.14)",
              borderRadius: "10px",
              padding: "10px 18px",
              fontSize: "13.5px",
              fontWeight: "600",
              cursor: "pointer",
            }}>
              ⇪ Bulk Upload CSV
            </button>
            <button onClick={openAddModal} style={{
              background: "#a855f7",
              color: "#fff",
              border: "none",
              borderRadius: "10px",
              padding: "10px 20px",
              fontSize: "13.5px",
              fontWeight: "600",
              cursor: "pointer",
            }}>
              + Add New Product
            </button>
          </div>
        </div>

        {/* Shopify-style Status Tabs */}
        <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "12px", flexWrap: "wrap" }}>
          {[
            { key: "all", label: `All (${products.length})` },
            { key: "active", label: `Active (${activeCount})` },
            { key: "draft", label: `Draft (${draftCount})` },
            { key: "gmc_on", label: `GMC On (${gmcOnCount})` },
            { key: "gmc_off", label: `GMC Off (${gmcOffCount})` },
          ].map((tab) => {
            const isTabActive = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => { setStatusFilter(tab.key); setPage(1); }}
                style={{
                  background: isTabActive ? "rgba(168,85,247,0.18)" : "rgba(255,255,255,0.03)",
                  border: isTabActive ? "1px solid rgba(168,85,247,0.5)" : "1px solid rgba(255,255,255,0.08)",
                  color: isTabActive ? "#e9d5ff" : "#aaa",
                  padding: "7px 14px",
                  borderRadius: "8px",
                  fontSize: "13px",
                  fontWeight: isTabActive ? "600" : "500",
                  cursor: "pointer",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search & Sort */}
        <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
          <input
            type="text"
            placeholder="Search products by title, SKU, or brand..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            style={{
              width: "100%",
              maxWidth: "400px",
              background: "rgba(255,255,255,0.02)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "10px",
              padding: "12px 16px",
              color: "#fff",
              fontSize: "14px",
              outline: "none",
            }}
          />

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "12.5px", color: "#888" }}>Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort products"
              style={{
                background: "#161616",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: "10px",
                padding: "10px 14px",
                color: "#fff",
                fontSize: "13.5px",
                outline: "none",
                cursor: "pointer",
              }}
            >
              <option value="newest_listed">Newly Listed (Newest First)</option>
              <option value="oldest_listed">Oldest Listed (Oldest First)</option>
              <option value="newest_modified">Newly Modified (Recently Updated)</option>
              <option value="oldest_modified">Oldest Modified (Least Recently Updated)</option>
              <option value="title_asc">Title: A → Z</option>
              <option value="title_desc">Title: Z → A</option>
              <option value="price_asc">Price: Low → High</option>
              <option value="price_desc">Price: High → Low</option>
              <option value="default">Catalog Order</option>
            </select>
            <span style={{ fontSize: "12px", color: "#666" }}>{filteredProducts.length} items</span>
          </div>
        </div>

        {tableNotice && (
          <div style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)", color: "#4ade80", padding: "12px 16px", borderRadius: "10px", fontSize: "13px" }}>
            {tableNotice}
          </div>
        )}
        {tableError && (
          <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: "#f87171", padding: "12px 16px", borderRadius: "10px", fontSize: "13px" }}>
            {tableError}
          </div>
        )}

        {/* Product Table */}
        {loading ? (
          <div style={{ color: "#aaa", fontSize: "14px" }}>Loading products catalog...</div>
        ) : (
          <>
          <div style={{
            background: "rgba(255,255,255,0.01)",
            border: "1px solid rgba(255,255,255,0.05)",
            borderRadius: "16px",
            overflowX: "auto",
            WebkitOverflowScrolling: "touch",
            width: "100%",
          }}>
            <table style={{ width: "100%", minWidth: "1020px", borderCollapse: "collapse", textAlign: "left", fontSize: "14px" }}>
              <thead>
                <tr style={{ background: "rgba(255,255,255,0.03)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                  <th style={{ padding: "16px 14px 16px 20px", width: "36px" }}>
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = someVisibleSelected;
                      }}
                      onChange={toggleSelectAllVisible}
                      aria-label="Select all visible products"
                      style={{ width: "16px", height: "16px", accentColor: "#a855f7", cursor: "pointer" }}
                    />
                  </th>
                  <th style={{ padding: "16px 16px", color: "#aaa", fontWeight: "500", width: "76px" }}>Image</th>
                  <th style={{ padding: "16px 16px", color: "#aaa", fontWeight: "500" }}>Title</th>
                  <th style={{ padding: "16px 12px", color: "#aaa", fontWeight: "500", width: "100px" }}>Status</th>
                  <th style={{ padding: "16px 12px", color: "#aaa", fontWeight: "500", width: "120px" }}>GMC Feed</th>
                  <th style={{ padding: "16px 16px", color: "#aaa", fontWeight: "500", width: "130px" }}>SKU</th>
                  <th style={{ padding: "16px 16px", color: "#aaa", fontWeight: "500", width: "140px" }}>Category</th>
                  <th style={{ padding: "16px 16px", color: "#aaa", fontWeight: "500", width: "90px" }}>Price</th>
                  <th style={{ padding: "16px 20px", color: "#aaa", fontWeight: "500", width: "220px", textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedProducts.map(({ product: p, originalIndex }) => {
                  const isSelected = selectedIndices.includes(originalIndex);
                  const isDraft = p.status === "draft";
                  return (
                    <tr
                      key={`${p.id || p.sku || p.title}-${originalIndex}`}
                      style={{
                        borderBottom: "1px solid rgba(255,255,255,0.04)",
                        background: isSelected ? "rgba(168,85,247,0.08)" : "transparent",
                      }}
                    >
                      <td style={{ padding: "12px 14px 12px 20px" }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectRow(originalIndex)}
                          aria-label={`Select ${p.title}`}
                          style={{ width: "16px", height: "16px", accentColor: "#a855f7", cursor: "pointer" }}
                        />
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <div style={{
                          width: "48px",
                          height: "48px",
                          borderRadius: "8px",
                          overflow: "hidden",
                          background: "#fff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}>
                          <img src={p.image_url} alt="" loading="lazy" decoding="async" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        </div>
                      </td>
                      <td style={{ padding: "12px 16px", fontWeight: "500", color: "#fff" }}>
                        <div>{p.title}</div>
                        {p.description && (
                          <div style={{ fontSize: "11.5px", color: "#777", marginTop: "2px", maxWidth: "320px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {p.description}
                          </div>
                        )}
                        {(p.createdAt || p.updatedAt) && (
                          <div style={{ display: "flex", gap: "10px", fontSize: "10.5px", color: "#666", marginTop: "4px" }}>
                            {p.createdAt && <span>Listed: {formatShortDate(p.createdAt)}</span>}
                            {p.updatedAt && <span>Modified: {formatShortDate(p.updatedAt)}</span>}
                          </div>
                        )}
                        {(() => {
                          const v = getProductVariations(p);
                          const sizeSummary = formatSizesLine(v.sizes);
                          if (!sizeSummary && v.colors.length === 0 && !v.hasPersonalization) return null;
                          return (
                            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px", marginTop: "6px" }}>
                              {v.colors.length > 0 && (
                                <div style={{ display: "flex", alignItems: "center", gap: "3px" }} title={v.colors.map((c) => c.name).join(", ")}>
                                  {v.colors.slice(0, 6).map((c, ci) => (
                                    <span key={ci} style={{ width: "11px", height: "11px", borderRadius: "50%", background: c.hex || "#888", border: "1px solid rgba(255,255,255,0.45)", display: "inline-block" }} />
                                  ))}
                                  {v.colors.length > 6 && <span style={{ fontSize: "10px", color: "#aaa" }}>+{v.colors.length - 6}</span>}
                                </div>
                              )}
                              {sizeSummary && (
                                <span style={{ fontSize: "10.5px", color: "#d8b4fe", background: "rgba(168,85,247,0.14)", border: "1px solid rgba(168,85,247,0.3)", padding: "2px 7px", borderRadius: "5px" }}>
                                  {sizeSummary}
                                </span>
                              )}
                              {v.hasPersonalization && (
                                <span style={{ fontSize: "10.5px", color: "#fcd34d", background: "rgba(251,191,36,0.12)", border: "1px solid rgba(251,191,36,0.3)", padding: "2px 7px", borderRadius: "5px" }}>
                                  Custom Note
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td style={{ padding: "12px 12px" }}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "4px 10px",
                            borderRadius: "999px",
                            fontSize: "11.5px",
                            fontWeight: "600",
                            background: isDraft ? "rgba(255,255,255,0.08)" : "rgba(34,197,94,0.14)",
                            color: isDraft ? "#bbb" : "#4ade80",
                            border: isDraft ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(34,197,94,0.3)",
                          }}
                        >
                          {isDraft ? "Draft" : "Active"}
                        </span>
                      </td>
                      <td style={{ padding: "12px 12px" }}>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={p.gmcEnabled === true}
                          disabled={togglingGmcIdx === originalIndex}
                          onClick={() => handleQuickGmcToggle(originalIndex, p)}
                          title={
                            p.gmcEnabled === true
                              ? "Included in /api/feeds/gmc.xml — click to exclude"
                              : "Excluded from /api/feeds/gmc.xml — click to include"
                          }
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "7px",
                            padding: "5px 10px",
                            borderRadius: "999px",
                            fontSize: "11.5px",
                            fontWeight: "600",
                            cursor: togglingGmcIdx === originalIndex ? "wait" : "pointer",
                            background: p.gmcEnabled === true ? "rgba(59,130,246,0.18)" : "rgba(255,255,255,0.05)",
                            color: p.gmcEnabled === true ? "#93c5fd" : "#9ca3af",
                            border: p.gmcEnabled === true
                              ? "1px solid rgba(59,130,246,0.45)"
                              : "1px solid rgba(255,255,255,0.14)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <span
                            style={{
                              width: "10px",
                              height: "10px",
                              borderRadius: "50%",
                              display: "inline-block",
                              border: p.gmcEnabled === true ? "3px solid #60a5fa" : "2px solid #6b7280",
                              background: p.gmcEnabled === true ? "#eff6ff" : "transparent",
                              boxSizing: "border-box",
                            }}
                          />
                          {togglingGmcIdx === originalIndex
                            ? "..."
                            : p.gmcEnabled === true
                            ? "GMC On"
                            : "GMC Off"}
                        </button>
                      </td>
                      <td style={{ padding: "12px 16px", color: "#ccc", fontFamily: "monospace", fontSize: "12.5px" }}>
                        {p.sku || "—"}
                      </td>
                      <td style={{ padding: "12px 16px", color: "#aaa" }}>
                        {(p.brand || "").replace("Moroccan ", "")}
                      </td>
                      <td style={{ padding: "12px 16px", fontWeight: "600", color: "#4ade80" }}>
                        {p.price}
                      </td>
                      <td style={{ padding: "12px 20px", textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            disabled={togglingStatusIdx === originalIndex}
                            onClick={() => handleQuickStatusToggle(originalIndex, p)}
                            style={{
                              background: isDraft ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.05)",
                              border: "none",
                              color: isDraft ? "#4ade80" : "#ccc",
                              padding: "6px 10px",
                              borderRadius: "6px",
                              cursor: "pointer",
                              fontSize: "12px",
                            }}
                          >
                            {togglingStatusIdx === originalIndex ? "..." : isDraft ? "Publish" : "Draft"}
                          </button>
                          <button onClick={() => openEditModal(originalIndex, p)} style={{
                            background: "rgba(255,255,255,0.05)",
                            border: "none",
                            color: "#fff",
                            padding: "6px 12px",
                            borderRadius: "6px",
                            cursor: "pointer",
                            fontSize: "12.5px",
                          }}>
                            Edit
                          </button>
                          {confirmDeleteIdx === originalIndex ? (
                            <>
                              <button
                                type="button"
                                disabled={deletingIdx === originalIndex}
                                onClick={() => handleDelete(originalIndex, p)}
                                style={{
                                  background: "#ef4444",
                                  border: "none",
                                  color: "#fff",
                                  padding: "6px 10px",
                                  borderRadius: "6px",
                                  cursor: deletingIdx === originalIndex ? "not-allowed" : "pointer",
                                  fontSize: "12px",
                                  fontWeight: "600",
                                }}
                              >
                                {deletingIdx === originalIndex ? "..." : "Confirm"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteIdx(null)}
                                style={{
                                  background: "rgba(255,255,255,0.08)",
                                  border: "none",
                                  color: "#ccc",
                                  padding: "6px 10px",
                                  borderRadius: "6px",
                                  cursor: "pointer",
                                  fontSize: "12px",
                                }}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button type="button" onClick={() => setConfirmDeleteIdx(originalIndex)} style={{
                              background: "rgba(239,68,68,0.1)",
                              border: "none",
                              color: "#f87171",
                              padding: "6px 12px",
                              borderRadius: "6px",
                              cursor: "pointer",
                              fontSize: "12.5px",
                            }}>
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", paddingTop: "4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12.5px", color: "#888" }}>
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                style={{
                  background: "#161616",
                  border: "1px solid rgba(255,255,255,0.12)",
                  borderRadius: "8px",
                  padding: "6px 10px",
                  color: "#fff",
                  fontSize: "12.5px",
                  cursor: "pointer",
                }}
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={0}>All</option>
              </select>
              <span>
                {filteredProducts.length === 0
                  ? "0 items"
                  : pageSize === 0
                  ? `Showing all ${filteredProducts.length}`
                  : `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filteredProducts.length)} of ${filteredProducts.length}`}
              </span>
            </div>

            {totalPages > 1 && (
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: safePage <= 1 ? "#555" : "#fff",
                    padding: "6px 12px",
                    borderRadius: "8px",
                    fontSize: "12.5px",
                    cursor: safePage <= 1 ? "not-allowed" : "pointer",
                  }}
                >
                  ← Prev
                </button>
                <span style={{ fontSize: "12.5px", color: "#ccc" }}>
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: safePage >= totalPages ? "#555" : "#fff",
                    padding: "6px 12px",
                    borderRadius: "8px",
                    fontSize: "12.5px",
                    cursor: safePage >= totalPages ? "not-allowed" : "pointer",
                  }}
                >
                  Next →
                </button>
              </div>
            )}
          </div>
          </>
        )}
      </div>

      {/* Shopify-style Floating Bulk Action Bar */}
      {selectedIndices.length > 0 && (
        <div
          style={{
            position: "fixed",
            bottom: "24px",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 900,
            background: "#1a1a1d",
            border: "1px solid rgba(255,255,255,0.16)",
            boxShadow: "0 16px 40px rgba(0,0,0,0.6)",
            borderRadius: "14px",
            padding: "12px 18px",
            display: "flex",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
            maxWidth: "92vw",
          }}
        >
          <span style={{ fontSize: "13px", fontWeight: "600", color: "#fff", paddingRight: "6px" }}>
            {selectedIndices.length} selected
          </span>

          <button
            type="button"
            disabled={bulkActionLoading}
            onClick={() => handleBulkAction("publish")}
            style={{
              background: "rgba(34,197,94,0.16)",
              border: "1px solid rgba(34,197,94,0.35)",
              color: "#4ade80",
              padding: "8px 14px",
              borderRadius: "8px",
              cursor: bulkActionLoading ? "not-allowed" : "pointer",
              fontSize: "12.5px",
              fontWeight: "600",
            }}
          >
            Publish (Active)
          </button>

          <button
            type="button"
            disabled={bulkActionLoading}
            onClick={() => handleBulkAction("draft")}
            style={{
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.16)",
              color: "#e5e5e5",
              padding: "8px 14px",
              borderRadius: "8px",
              cursor: bulkActionLoading ? "not-allowed" : "pointer",
              fontSize: "12.5px",
              fontWeight: "600",
            }}
          >
            Make as draft
          </button>

          <button
            type="button"
            disabled={bulkActionLoading}
            onClick={() => handleBulkAction("gmc_on")}
            style={{
              background: "rgba(59,130,246,0.18)",
              border: "1px solid rgba(59,130,246,0.4)",
              color: "#93c5fd",
              padding: "8px 14px",
              borderRadius: "8px",
              cursor: bulkActionLoading ? "not-allowed" : "pointer",
              fontSize: "12.5px",
              fontWeight: "600",
            }}
          >
            GMC On
          </button>

          <button
            type="button"
            disabled={bulkActionLoading}
            onClick={() => handleBulkAction("gmc_off")}
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.14)",
              color: "#d1d5db",
              padding: "8px 14px",
              borderRadius: "8px",
              cursor: bulkActionLoading ? "not-allowed" : "pointer",
              fontSize: "12.5px",
              fontWeight: "600",
            }}
          >
            GMC Off
          </button>

          {confirmBulkDelete ? (
            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
              <button
                type="button"
                disabled={bulkActionLoading}
                onClick={() => handleBulkAction("delete")}
                style={{
                  background: "#ef4444",
                  border: "none",
                  color: "#fff",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  cursor: bulkActionLoading ? "not-allowed" : "pointer",
                  fontSize: "12.5px",
                  fontWeight: "600",
                }}
              >
                {bulkActionLoading ? "Working..." : `Confirm Delete (${selectedIndices.length})`}
              </button>
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(false)}
                style={{
                  background: "transparent",
                  border: "1px solid rgba(255,255,255,0.15)",
                  color: "#aaa",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={bulkActionLoading}
              onClick={() => setConfirmBulkDelete(true)}
              style={{
                background: "rgba(239,68,68,0.14)",
                border: "1px solid rgba(239,68,68,0.35)",
                color: "#f87171",
                padding: "8px 14px",
                borderRadius: "8px",
                cursor: bulkActionLoading ? "not-allowed" : "pointer",
                fontSize: "12.5px",
                fontWeight: "600",
              }}
            >
              Delete products
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSelectedIndices([]);
              setConfirmBulkDelete(false);
            }}
            style={{
              background: "transparent",
              border: "none",
              color: "#888",
              cursor: "pointer",
              fontSize: "12px",
              padding: "6px 8px",
            }}
          >
            Clear
          </button>
        </div>
      )}

      {/* Bulk CSV / XLSX Upload Modal */}
      {isBulkModalOpen && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0,0,0,0.82)",
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "20px",
        }}>
          <div style={{
            background: "#121212",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "20px",
            width: "100%",
            maxWidth: "820px",
            maxHeight: "90vh",
            overflowY: "auto",
            padding: "32px",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h2 style={{ fontSize: "20px", fontWeight: "700", color: "#fff", margin: "0 0 4px" }}>
                  Bulk Upload Products (CSV / XLSX)
                </h2>
                <p style={{ fontSize: "13px", color: "#999", margin: 0 }}>
                  Upload a CSV or Excel file with title, SKU, price, description, main image, gallery images, and any extra columns.
                </p>
              </div>
              <button onClick={() => setIsBulkModalOpen(false)} style={{
                background: "transparent",
                border: "none",
                color: "#888",
                fontSize: "24px",
                cursor: "pointer",
              }}>&times;</button>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  id="bulk-csv-input"
                  onChange={handleBulkFileChange}
                  style={{ display: "none" }}
                />
                <label htmlFor="bulk-csv-input" style={{
                  background: "#a855f7",
                  color: "#fff",
                  padding: "10px 18px",
                  borderRadius: "10px",
                  cursor: "pointer",
                  fontSize: "13px",
                  fontWeight: "600",
                }}>
                  {bulkLoading ? "Reading file..." : "Choose CSV / XLSX File"}
                </label>
                {bulkFile && <span style={{ fontSize: "12.5px", color: "#ccc" }}>{bulkFile.name}</span>}
              </div>

              <button type="button" onClick={downloadCsvTemplate} style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "#ddd",
                borderRadius: "10px",
                padding: "9px 14px",
                fontSize: "12.5px",
                cursor: "pointer",
              }}>
                Download CSV Template
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxWidth: "360px" }}>
              <label style={{ fontSize: "12px", color: "#aaa" }}>Import Mode</label>
              <select value={bulkMode} onChange={(e) => setBulkMode(e.target.value)} style={inputStyle}>
                <option value="upsert">Update matching SKU/title & add new (recommended)</option>
                <option value="append">Append all rows as new products</option>
                <option value="replace">Replace entire catalog with this file</option>
              </select>
            </div>

            {bulkError && (
              <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: "#f87171", padding: "12px 14px", borderRadius: "10px", fontSize: "13px" }}>
                {bulkError}
              </div>
            )}

            {bulkSuccess && (
              <div style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)", color: "#4ade80", padding: "12px 14px", borderRadius: "10px", fontSize: "13px" }}>
                {bulkSuccess}
              </div>
            )}

            {bulkPreview && (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", fontSize: "12.5px", color: "#ccc" }}>
                  <span><strong>{bulkPreview.totalParsed}</strong> products detected</span>
                  <span>Sheet: <strong>{bulkPreview.sheetName}</strong></span>
                  <span>Mapped: <strong>{bulkPreview.mappedFields?.join(", ")}</strong></span>
                  {bulkPreview.skipped > 0 && <span>Skipped rows: <strong>{bulkPreview.skipped}</strong></span>}
                </div>

                <div style={{ border: "1px solid rgba(255,255,255,0.08)", borderRadius: "12px", overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px", textAlign: "left" }}>
                    <thead>
                      <tr style={{ background: "rgba(255,255,255,0.04)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                        <th style={{ padding: "10px 12px", color: "#aaa" }}>Main</th>
                        <th style={{ padding: "10px 12px", color: "#aaa" }}>Title</th>
                        <th style={{ padding: "10px 12px", color: "#aaa" }}>SKU</th>
                        <th style={{ padding: "10px 12px", color: "#aaa" }}>Price</th>
                        <th style={{ padding: "10px 12px", color: "#aaa" }}>Gallery</th>
                        <th style={{ padding: "10px 12px", color: "#aaa" }}>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bulkPreview.preview.map((item, idx) => (
                        <tr key={idx} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                          <td style={{ padding: "8px 12px" }}>
                            {item.image_url ? (
                              <img src={item.image_url} alt="" style={{ width: "36px", height: "36px", objectFit: "cover", borderRadius: "6px", background: "#fff" }} />
                            ) : "—"}
                          </td>
                          <td style={{ padding: "8px 12px", color: "#fff", maxWidth: "180px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.title}</td>
                          <td style={{ padding: "8px 12px", color: "#ccc", fontFamily: "monospace" }}>{item.sku || "—"}</td>
                          <td style={{ padding: "8px 12px", color: "#4ade80", fontWeight: "600" }}>{item.price || "—"}</td>
                          <td style={{ padding: "8px 12px", color: "#aaa" }}>{item.gallery?.length || 0}</td>
                          <td style={{ padding: "8px 12px", color: "#999", maxWidth: "220px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.description || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "4px" }}>
              <button type="button" onClick={() => setIsBulkModalOpen(false)} style={{
                background: "transparent",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "#aaa",
                borderRadius: "10px",
                padding: "10px 20px",
                cursor: "pointer",
                fontSize: "13.5px",
              }}>
                Close
              </button>
              <button
                type="button"
                onClick={handleBulkImport}
                disabled={!bulkFile || bulkImporting || bulkLoading}
                style={{
                  background: !bulkFile || bulkImporting ? "rgba(168,85,247,0.4)" : "#a855f7",
                  color: "#fff",
                  border: "none",
                  borderRadius: "10px",
                  padding: "10px 24px",
                  cursor: !bulkFile || bulkImporting ? "not-allowed" : "pointer",
                  fontSize: "13.5px",
                  fontWeight: "600",
                }}
              >
                {bulkImporting ? "Importing..." : `Import Products (${bulkMode})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CRUD Dialog Modal */}
      {isModalOpen && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0,0,0,0.8)",
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "20px",
        }}>
          <div style={{
            background: "#121212",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "20px",
            width: "100%",
            maxWidth: "640px",
            maxHeight: "90vh",
            overflowY: "auto",
            padding: "32px",
            display: "flex",
            flexDirection: "column",
            gap: "24px",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontSize: "20px", fontWeight: "600", color: "#fff", margin: 0 }}>
                {editIndex !== null ? "Edit Product" : "Add Product"}
              </h2>
              <button onClick={() => setIsModalOpen(false)} style={{
                background: "transparent",
                border: "none",
                color: "#888",
                fontSize: "24px",
                cursor: "pointer",
              }}>&times;</button>
            </div>

            {formSuccess && <div style={{ color: "#4ade80", fontSize: "14px" }}>{formSuccess}</div>}
            {formError && <div style={{ color: "#f87171", fontSize: "14px" }}>{formError}</div>}

            <form onSubmit={handleFormSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {/* Row 1 */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 140px 120px", gap: "16px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "12px", color: "#aaa" }}>Product Title *</label>
                  <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required style={inputStyle} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "12px", color: "#aaa" }}>SKU</label>
                  <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="HBS-001" style={inputStyle} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "12px", color: "#aaa" }}>Price (e.g. $86) *</label>
                  <input type="text" value={price} onChange={(e) => setPrice(e.target.value)} required style={inputStyle} />
                </div>
              </div>

              {/* Row 2: Category, Status, Wholesale URL */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 150px 1fr", gap: "16px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "12px", color: "#aaa" }}>Category Collection *</label>
                  <select value={brand} onChange={(e) => setBrand(e.target.value)} style={inputStyle}>
                    {categories.map((cat) => (
                      <option key={cat.brand} value={cat.brand}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "12px", color: "#aaa" }}>Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value)} style={inputStyle}>
                    <option value="active">Active (Published)</option>
                    <option value="draft">Draft (Unpublished)</option>
                  </select>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <label style={{ fontSize: "12px", color: "#aaa" }}>Wholesale Link (URL)</label>
                    {productUrl && (
                      <a href={productUrl} target="_blank" rel="noreferrer" style={{ fontSize: "11px", color: "#c084fc", textDecoration: "none" }}>
                        Open ↗
                      </a>
                    )}
                  </div>
                  <input type="text" value={productUrl} onChange={(e) => setProductUrl(e.target.value)} placeholder="https://www.faire.com/product/..." style={inputStyle} />
                </div>
              </div>

              {/* Row 3 (Colors) */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "12px", color: "#aaa" }}>Primary Color Tag</label>
                  <input type="text" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} placeholder="black, brown, etc" style={inputStyle} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "12px", color: "#aaa" }}>Color hex value</label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input type="color" value={primaryColorHex} onChange={(e) => setPrimaryColorHex(e.target.value)} style={{ width: "40px", height: "40px", border: "none", background: "transparent", cursor: "pointer" }} />
                    <input type="text" value={primaryColorHex} onChange={(e) => setPrimaryColorHex(e.target.value)} style={inputStyle} />
                  </div>
                </div>
              </div>

              {/* Description */}
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontSize: "12px", color: "#aaa" }}>Product Description</label>
                <textarea rows="4" value={description} onChange={(e) => setDescription(e.target.value)} style={{ ...inputStyle, resize: "vertical" }} />
              </div>

              {/* Main Image File Upload & URL */}
              <div style={{
                background: "rgba(255,255,255,0.02)",
                border: "1px dashed rgba(255,255,255,0.1)",
                borderRadius: "12px",
                padding: "20px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}>
                <span style={{ fontSize: "12px", fontWeight: "600", color: "#fff" }}>Main Product Photo *</span>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
                  {imageUrl && (
                    <img
                      src={imageUrl}
                      alt="Main preview"
                      style={{ width: "64px", height: "64px", borderRadius: "10px", objectFit: "cover", background: "#fff", border: "1px solid rgba(255,255,255,0.15)", flexShrink: 0 }}
                    />
                  )}
                  <div style={{ flex: 1, minWidth: "200px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="Paste image URL or upload file below..."
                      style={inputStyle}
                    />
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, false)} style={{ display: "none" }} id="main-photo-upload" />
                      <label htmlFor="main-photo-upload" style={{
                        background: "rgba(255,255,255,0.08)",
                        color: "#fff",
                        padding: "7px 14px",
                        borderRadius: "8px",
                        cursor: "pointer",
                        fontSize: "12px",
                      }}>
                        {uploadingMain ? "Uploading main photo..." : "Upload Image File"}
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* Gallery Images List */}
              <div style={{
                background: "rgba(255,255,255,0.02)",
                border: "1px dashed rgba(255,255,255,0.1)",
                borderRadius: "12px",
                padding: "20px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "12px", fontWeight: "600", color: "#fff" }}>Gallery Images ({gallery.length})</span>
                  <div>
                    <input type="file" accept="image/*" multiple onChange={(e) => handleImageUpload(e, true)} style={{ display: "none" }} id="gallery-photo-upload" />
                    <label htmlFor="gallery-photo-upload" style={{
                      background: "#a855f7",
                      color: "#fff",
                      padding: "6px 12px",
                      borderRadius: "6px",
                      cursor: "pointer",
                      fontSize: "11.5px",
                      fontWeight: "600",
                    }}>
                      {uploadingGallery ? "Uploading..." : "+ Upload Photos"}
                    </label>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    type="text"
                    value={galleryUrlInput}
                    onChange={(e) => setGalleryUrlInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addGalleryUrl(); } }}
                    placeholder="Paste gallery image URL and click Add..."
                    style={inputStyle}
                  />
                  <button type="button" onClick={addGalleryUrl} style={{
                    background: "rgba(255,255,255,0.08)",
                    border: "1px solid rgba(255,255,255,0.12)",
                    color: "#fff",
                    padding: "0 14px",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "12.5px",
                    whiteSpace: "nowrap",
                  }}>
                    + Add URL
                  </button>
                </div>

                {gallery.length > 0 && (
                  <div style={{ display: "flex", gap: "10px", overflowX: "auto", padding: "6px 0" }}>
                    {gallery.map((url, idx) => (
                      <div key={`${url}-${idx}`} style={{ display: "flex", flexDirection: "column", gap: "4px", flexShrink: 0, width: "76px" }}>
                        <div style={{ position: "relative", width: "76px", height: "76px", borderRadius: "8px", overflow: "hidden", border: "1px solid rgba(255,255,255,0.12)", background: "#fff" }}>
                          <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          <button type="button" title="Remove" onClick={() => removeFromGallery(idx)} style={{
                            position: "absolute",
                            top: "2px",
                            right: "2px",
                            background: "rgba(239,68,68,0.9)",
                            border: "none",
                            color: "#fff",
                            width: "18px",
                            height: "18px",
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}>&times;</button>
                          <button type="button" title="Set as main image" onClick={() => setGalleryAsMain(idx)} style={{
                            position: "absolute",
                            bottom: "2px",
                            left: "2px",
                            background: "rgba(0,0,0,0.7)",
                            border: "none",
                            color: "#fbbf24",
                            width: "18px",
                            height: "18px",
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "10px",
                            cursor: "pointer",
                          }}>★</button>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: "2px" }}>
                          <button type="button" disabled={idx === 0} onClick={() => moveGalleryItem(idx, -1)} style={{
                            flex: 1, background: "rgba(255,255,255,0.06)", border: "none", color: idx === 0 ? "#444" : "#ddd", borderRadius: "4px", fontSize: "11px", cursor: idx === 0 ? "default" : "pointer", padding: "2px 0",
                          }}>‹</button>
                          <button type="button" disabled={idx === gallery.length - 1} onClick={() => moveGalleryItem(idx, 1)} style={{
                            flex: 1, background: "rgba(255,255,255,0.06)", border: "none", color: idx === gallery.length - 1 ? "#444" : "#ddd", borderRadius: "4px", fontSize: "11px", cursor: idx === gallery.length - 1 ? "default" : "pointer", padding: "2px 0",
                          }}>›</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Extra Imported Details */}
              <div style={{
                background: "rgba(255,255,255,0.02)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: "12px",
                padding: "16px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "12px", fontWeight: "600", color: "#fff" }}>Extra Product Details ({detailsEntries.length})</span>
                  <button type="button" onClick={() => setDetailsEntries((prev) => [...prev, { key: "", value: "" }])} style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: "#ddd",
                    padding: "4px 10px",
                    borderRadius: "6px",
                    fontSize: "11.5px",
                    cursor: "pointer",
                  }}>
                    + Add Detail
                  </button>
                </div>
                {detailsEntries.map((entry, idx) => (
                  <div key={idx} style={{ display: "grid", gridTemplateColumns: "160px 1fr 32px", gap: "8px", alignItems: "center" }}>
                    <input
                      type="text"
                      value={entry.key}
                      onChange={(e) => setDetailsEntries((prev) => prev.map((it, i) => i === idx ? { ...it, key: e.target.value } : it))}
                      placeholder="Field (e.g. Material)"
                      style={{ ...inputStyle, padding: "7px 10px", fontSize: "12.5px" }}
                    />
                    <input
                      type="text"
                      value={entry.value}
                      onChange={(e) => setDetailsEntries((prev) => prev.map((it, i) => i === idx ? { ...it, value: e.target.value } : it))}
                      placeholder="Value"
                      style={{ ...inputStyle, padding: "7px 10px", fontSize: "12.5px" }}
                    />
                    <button type="button" onClick={() => setDetailsEntries((prev) => prev.filter((_, i) => i !== idx))} style={{
                      background: "rgba(239,68,68,0.15)",
                      border: "none",
                      color: "#f87171",
                      borderRadius: "6px",
                      height: "32px",
                      cursor: "pointer",
                    }}>&times;</button>
                  </div>
                ))}
              </div>

              {/* Variations: Sizes, Colors & Personalization Note */}
              <div style={{
                background: "rgba(168,85,247,0.04)",
                border: "1px solid rgba(168,85,247,0.22)",
                borderRadius: "12px",
                padding: "16px",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                  <span style={{ fontSize: "12.5px", fontWeight: "700", color: "#e9d5ff" }}>
                    Variations (Sizes, Colors &amp; Personalization)
                  </span>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => {
                        const detected = extractVariationsFromProduct({ title, description, price });
                        if (detected.sizes.length > 0) setSizesEntries(detected.sizes);
                        if (detected.colors.length > 0) setColorsEntries(detected.colors);
                        if (detected.hasPersonalization) {
                          setHasPersonalization(true);
                          if (!personalizationPrompt) setPersonalizationPrompt(detected.personalizationPrompt);
                        }
                      }}
                      style={{
                        background: "rgba(168,85,247,0.18)",
                        border: "1px solid rgba(168,85,247,0.4)",
                        color: "#e9d5ff",
                        padding: "4px 10px",
                        borderRadius: "6px",
                        fontSize: "11px",
                        cursor: "pointer",
                      }}
                    >
                      Auto-detect from description
                    </button>
                  </div>
                </div>

                {/* Sizes Editor */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
                    <span style={{ fontSize: "11.5px", fontWeight: "600", color: "#ddd" }}>
                      Sizes ({sizesEntries.length})
                    </span>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => {
                          const baseList = sizesEntries.length > 0 ? sizesEntries : ["Small", "Medium", "Large"];
                          setSizesEntries(buildSizesWithStepPrices(baseList.map((s) => (typeof s === "string" ? s : s.label)), price || "$45", 7));
                        }}
                        style={{
                          background: "rgba(34,197,94,0.14)",
                          border: "1px solid rgba(34,197,94,0.3)",
                          color: "#86efac",
                          padding: "4px 9px",
                          borderRadius: "6px",
                          fontSize: "11px",
                          cursor: "pointer",
                        }}
                      >
                        Auto $7 Step (L = Price)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSizesEntries((prev) => [...prev, { label: "", abbr: "", price: price || "" }])}
                        style={{
                          background: "rgba(255,255,255,0.06)",
                          border: "1px solid rgba(255,255,255,0.12)",
                          color: "#ddd",
                          padding: "4px 10px",
                          borderRadius: "6px",
                          fontSize: "11px",
                          cursor: "pointer",
                        }}
                      >
                        + Add Size
                      </button>
                    </div>
                  </div>
                  {sizesEntries.map((sz, idx) => (
                    <div key={idx} style={{ display: "grid", gridTemplateColumns: "1fr 78px 100px 32px", gap: "8px", alignItems: "center" }}>
                      <input
                        type="text"
                        value={sz.label}
                        onChange={(e) => {
                          const label = e.target.value;
                          setSizesEntries((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, label, abbr: it.abbr || getSizeAbbr(label) } : it))
                          );
                        }}
                        placeholder="Label (Small, Medium, Large, EU 40)"
                        style={{ ...inputStyle, padding: "7px 10px", fontSize: "12.5px" }}
                      />
                      <input
                        type="text"
                        value={sz.abbr}
                        onChange={(e) => setSizesEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, abbr: e.target.value } : it)))}
                        placeholder="S/M/L"
                        style={{ ...inputStyle, padding: "7px 10px", fontSize: "12.5px" }}
                      />
                      <input
                        type="text"
                        value={sz.price}
                        onChange={(e) => setSizesEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, price: e.target.value } : it)))}
                        placeholder="$45"
                        style={{ ...inputStyle, padding: "7px 10px", fontSize: "12.5px" }}
                      />
                      <button
                        type="button"
                        onClick={() => setSizesEntries((prev) => prev.filter((_, i) => i !== idx))}
                        style={{ background: "rgba(239,68,68,0.15)", border: "none", color: "#f87171", borderRadius: "6px", height: "32px", cursor: "pointer" }}
                      >
                        &times;
                      </button>
                    </div>
                  ))}
                </div>

                {/* Colors Editor */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "11.5px", fontWeight: "600", color: "#ddd" }}>
                      Color Swatches ({colorsEntries.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setColorsEntries((prev) => [...prev, { name: "", hex: "#888888" }])}
                      style={{
                        background: "rgba(255,255,255,0.06)",
                        border: "1px solid rgba(255,255,255,0.12)",
                        color: "#ddd",
                        padding: "4px 10px",
                        borderRadius: "6px",
                        fontSize: "11px",
                        cursor: "pointer",
                      }}
                    >
                      + Add Color
                    </button>
                  </div>
                  {colorsEntries.map((col, idx) => (
                    <div key={idx} style={{ display: "grid", gridTemplateColumns: "1fr 44px 100px 32px", gap: "8px", alignItems: "center" }}>
                      <input
                        type="text"
                        value={col.name}
                        onChange={(e) => {
                          const name = e.target.value;
                          const autoHex = normalizeColorHex(name, "");
                          setColorsEntries((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, name, hex: autoHex || it.hex } : it))
                          );
                        }}
                        placeholder="Color name (Black, Natural, Red...)"
                        style={{ ...inputStyle, padding: "7px 10px", fontSize: "12.5px" }}
                      />
                      <input
                        type="color"
                        value={/^#[0-9a-f]{6}$/i.test(col.hex) ? col.hex : "#888888"}
                        onChange={(e) => setColorsEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, hex: e.target.value } : it)))}
                        style={{ width: "40px", height: "32px", border: "none", background: "transparent", cursor: "pointer" }}
                      />
                      <input
                        type="text"
                        value={col.hex}
                        onChange={(e) => setColorsEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, hex: e.target.value } : it)))}
                        placeholder="#1a1a1a"
                        style={{ ...inputStyle, padding: "7px 10px", fontSize: "12.5px" }}
                      />
                      <button
                        type="button"
                        onClick={() => setColorsEntries((prev) => prev.filter((_, i) => i !== idx))}
                        style={{ background: "rgba(239,68,68,0.15)", border: "none", color: "#f87171", borderRadius: "6px", height: "32px", cursor: "pointer" }}
                      >
                        &times;
                      </button>
                    </div>
                  ))}
                </div>

                {/* Personalization Toggle */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", paddingTop: "4px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "#eee", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={hasPersonalization}
                      onChange={(e) => setHasPersonalization(e.target.checked)}
                      style={{ accentColor: "#a855f7", width: "15px", height: "15px" }}
                    />
                    Show personalization / custom color note input automatically on product selection
                  </label>
                  {hasPersonalization && (
                    <input
                      type="text"
                      value={personalizationPrompt}
                      onChange={(e) => setPersonalizationPrompt(e.target.value)}
                      placeholder="Prompt text (e.g. Add your preferred color or custom name)"
                      style={{ ...inputStyle, padding: "7px 10px", fontSize: "12.5px" }}
                    />
                  )}
                </div>

                {/* Google Merchant Center & Manual Social Posting */}
                <div style={{
                  marginTop: "14px",
                  padding: "12px 14px",
                  borderRadius: "10px",
                  background: "rgba(99,102,241,0.08)",
                  border: "1px solid rgba(129,140,248,0.22)",
                  display: "grid",
                  gap: "10px",
                }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#e5e7eb", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={gmcEnabled}
                      onChange={(e) => setGmcEnabled(e.target.checked)}
                      style={{ accentColor: "#a855f7", width: "15px", height: "15px" }}
                    />
                    Include in Google Merchant Center (GMC) feed (/api/feeds/gmc.xml) — off by default for new products
                  </label>
                  {editIndex !== null && (
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      {["post_instagram", "post_pinterest"].map((action) => (
                        <button
                          key={action}
                          type="button"
                          disabled={socialPosting === action || !title.trim() || !imageUrl.trim()}
                          onClick={async () => {
                            setSocialPosting(action);
                            setFormError("");
                            setFormSuccess("");
                            try {
                              const token = localStorage.getItem("admin_token");
                              const res = await fetch("/api/admin/integrations", {
                                method: "POST",
                                headers: {
                                  "Content-Type": "application/json",
                                  Authorization: `Bearer ${token}`,
                                },
                                body: JSON.stringify({
                                  action,
                                  product: { title, sku, price, description, image_url: imageUrl, product_url: productUrl, brand },
                                }),
                              });
                              const data = await res.json();
                              if (!res.ok) throw new Error(data.error || "Social post failed");
                              setFormSuccess(
                                action === "post_instagram"
                                  ? "Posted to Instagram!"
                                  : "Pinned to Pinterest!"
                              );
                            } catch (err) {
                              setFormError(err.message || "Social post failed");
                            } finally {
                              setSocialPosting("");
                            }
                          }}
                          style={{
                            background: "rgba(255,255,255,0.08)",
                            border: "1px solid rgba(255,255,255,0.16)",
                            color: "#f5f5f5",
                            borderRadius: "8px",
                            padding: "7px 12px",
                            fontSize: "12px",
                            fontWeight: "600",
                            cursor: "pointer",
                          }}
                        >
                          {socialPosting === action
                            ? "Posting..."
                            : action === "post_instagram"
                            ? "Post to Instagram"
                            : "Post to Pinterest"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Submit Buttons */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "12px" }}>
                <button type="button" onClick={() => setIsModalOpen(false)} style={{
                  background: "transparent",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "#aaa",
                  borderRadius: "10px",
                  padding: "10px 20px",
                  cursor: "pointer",
                  fontSize: "13.5px",
                }}>
                  Cancel
                </button>
                <button type="submit" style={{
                  background: "#a855f7",
                  color: "#fff",
                  border: "none",
                  borderRadius: "10px",
                  padding: "10px 24px",
                  cursor: "pointer",
                  fontSize: "13.5px",
                  fontWeight: "600",
                }}>
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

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