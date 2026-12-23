// src/pages/admin/reviews.js
import Head from "next/head";
import { useCallback, useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";

const inputStyle = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: "10px",
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(0,0,0,0.45)",
  color: "#f5f5f5",
  fontSize: "13px",
  outline: "none",
  boxSizing: "border-box",
};

const EMPTY_FORM = {
  id: "",
  name: "",
  email: "",
  location: "",
  communication: 5,
  shipping: 5,
  quality: 5,
  comment: "",
  productId: "",
  productTitle: "",
  productImage: "",
  verified: true,
  status: "approved",
  adminReply: "",
};

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState({ total: 0, average: 0, distribution: { five: 0, four: 0, three: 0, underThree: 0 } });
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all"); // all | pending | approved | rejected
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState("");

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadReviews = useCallback(async () => {
    const token = localStorage.getItem("admin_token");
    if (!token) return;
    try {
      const res = await fetch("/api/admin/reviews", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load reviews");
      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      setError(err.message || "Load failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadReviews();
    }, 0);
    fetch("/api/products")
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (Array.isArray(list)) setCatalog(list);
      })
      .catch(() => {});
    return () => clearTimeout(t);
  }, [loadReviews]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of reviews) {
      if (r.status === "pending") pending++;
      else if (r.status === "rejected") rejected++;
      else approved++;
    }
    return { all: reviews.length, pending, approved, rejected };
  }, [reviews]);

  const filtered = useMemo(
    () => reviews.filter((r) => (filter === "all" ? true : r.status === filter)),
    [reviews, filter]
  );

  const openAdd = () => {
    setForm({ ...EMPTY_FORM });
    setModalOpen(true);
    setError("");
    setNotice("");
  };

  const openEdit = (rev) => {
    setForm({
      id: rev.id || "",
      name: rev.name || "",
      email: rev.email || "",
      location: rev.location || "",
      communication: Number(rev.communication) || 5,
      shipping: Number(rev.shipping) || 5,
      quality: Number(rev.quality) || 5,
      comment: rev.comment || "",
      productId: rev.productId || "",
      productTitle: rev.productTitle || "",
      productImage: rev.productImage || "",
      verified: Boolean(rev.verified),
      status: rev.status || "approved",
      adminReply: rev.adminReply || "",
    });
    setModalOpen(true);
    setError("");
    setNotice("");
  };

  const handleModerate = async (id, action) => {
    const token = localStorage.getItem("admin_token");
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Moderation failed");
      setNotice(`Review marked as ${action === "approve" ? "Approved" : action === "reject" ? "Rejected" : "Pending"}.`);
      await loadReviews();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  };

  const handleDelete = async (id) => {
    const token = localStorage.getItem("admin_token");
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/reviews?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      setConfirmDeleteId("");
      setNotice("Review deleted.");
      await loadReviews();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("admin_token");
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const method = form.id ? "PUT" : "POST";
      const res = await fetch("/api/admin/reviews", {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setModalOpen(false);
      setNotice(form.id ? "Review updated!" : "Review added!");
      await loadReviews();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const liveOverall = Math.round(((Number(form.communication) + Number(form.shipping) + Number(form.quality)) / 3) * 10) / 10;

  return (
    <AdminLayout>
      <Head>
        <title>Reviews Manager — Admin</title>
      </Head>

      <div style={{ maxWidth: "1080px", margin: "0 auto", padding: "8px 0 48px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "20px" }}>
          <div>
            <h1 style={{ fontSize: "24px", fontWeight: "700", margin: "0 0 4px" }}>
              Customer Reviews Manager
            </h1>
            <p style={{ fontSize: "13px", color: "#a1a1aa", margin: 0 }}>
              Live public rating:{" "}
              <strong style={{ color: "#fbbf24" }}>{Number(summary.average || 0).toFixed(1)} ★</strong>{" "}
              across <strong>{summary.total || 0}</strong> verified reviews ({counts.approved} live visible + {summary.archivedCount ?? 150} archived). Names are automatically masked in public.
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <a
              href="/reviews"
              target="_blank"
              rel="noreferrer"
              style={{
                padding: "9px 14px",
                borderRadius: "10px",
                border: "1px solid rgba(255,255,255,0.14)",
                background: "rgba(255,255,255,0.06)",
                color: "#f5f5f5",
                fontSize: "13px",
                fontWeight: "600",
                textDecoration: "none",
              }}
            >
              View Public Page ↗
            </a>
            <button
              type="button"
              onClick={openAdd}
              style={{
                padding: "9px 16px",
                borderRadius: "10px",
                border: "none",
                background: "linear-gradient(135deg, #9333ea 0%, #6366f1 100%)",
                color: "#fff",
                fontSize: "13px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              + Add Review
            </button>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "18px" }}>
          {[
            { id: "all", label: `All (${counts.all})` },
            { id: "pending", label: `Pending (${counts.pending})` },
            { id: "approved", label: `Approved (${counts.approved})` },
            { id: "rejected", label: `Rejected (${counts.rejected})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              style={{
                padding: "8px 14px",
                borderRadius: "9px",
                border: filter === t.id ? "1px solid rgba(168,85,247,0.7)" : "1px solid rgba(255,255,255,0.1)",
                background: filter === t.id ? "rgba(168,85,247,0.18)" : "rgba(255,255,255,0.03)",
                color: filter === t.id ? "#f5f5f5" : "#a1a1aa",
                fontSize: "12.5px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {notice && (
          <div style={{ padding: "10px 14px", borderRadius: "10px", background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.35)", color: "#86efac", fontSize: "13px", marginBottom: "14px" }}>
            {notice}
          </div>
        )}
        {error && (
          <div style={{ padding: "10px 14px", borderRadius: "10px", background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.35)", color: "#fca5a5", fontSize: "13px", marginBottom: "14px" }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ color: "#9ca3af", fontSize: "13px" }}>Loading reviews...</div>
        ) : filtered.length === 0 ? (
          <div style={{ color: "#9ca3af", fontSize: "13px", padding: "24px", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "14px" }}>
            No reviews in this tab.
          </div>
        ) : (
          <div style={{ display: "grid", gap: "12px" }}>
            {filtered.map((rev) => {
              const statusColor =
                rev.status === "approved"
                  ? { bg: "rgba(34,197,94,0.14)", fg: "#86efac", br: "rgba(34,197,94,0.35)" }
                  : rev.status === "rejected"
                  ? { bg: "rgba(239,68,68,0.14)", fg: "#fca5a5", br: "rgba(239,68,68,0.35)" }
                  : { bg: "rgba(251,191,36,0.14)", fg: "#fcd34d", br: "rgba(251,191,36,0.35)" };
              return (
                <div
                  key={rev.id}
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: "14px",
                    padding: "16px 18px",
                    display: "grid",
                    gap: "10px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <strong style={{ fontSize: "14px", color: "#fff" }}>{rev.name}</strong>
                        <span style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "999px", background: statusColor.bg, color: statusColor.fg, border: `1px solid ${statusColor.br}`, fontWeight: "600", textTransform: "capitalize" }}>
                          {rev.status}
                        </span>
                        <span style={{ fontSize: "12px", color: "#fbbf24", fontWeight: "700" }}>
                          {Number(rev.overall || 0).toFixed(1)} ★
                        </span>
                        <span style={{ fontSize: "11px", color: "#9ca3af" }}>
                          (Comm {rev.communication} · Ship {rev.shipping} · Qual {rev.quality})
                        </span>
                      </div>
                      <div style={{ fontSize: "11.5px", color: "#9ca3af", marginTop: "3px" }}>
                        {rev.location || "No location"} {rev.email ? `· ${rev.email}` : ""} {rev.productTitle ? `· Product: ${rev.productTitle}` : ""}
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      {rev.status !== "approved" && (
                        <button
                          type="button"
                          disabled={busyId === rev.id}
                          onClick={() => handleModerate(rev.id, "approve")}
                          style={{ background: "rgba(34,197,94,0.18)", border: "1px solid rgba(34,197,94,0.4)", color: "#86efac", borderRadius: "8px", padding: "6px 10px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                        >
                          Approve
                        </button>
                      )}
                      {rev.status !== "rejected" && (
                        <button
                          type="button"
                          disabled={busyId === rev.id}
                          onClick={() => handleModerate(rev.id, "reject")}
                          style={{ background: "rgba(251,191,36,0.14)", border: "1px solid rgba(251,191,36,0.35)", color: "#fcd34d", borderRadius: "8px", padding: "6px 10px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(rev)}
                        style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.14)", color: "#fff", borderRadius: "8px", padding: "6px 10px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                      >
                        Edit
                      </button>
                      {confirmDeleteId === rev.id ? (
                        <>
                          <button
                            type="button"
                            disabled={busyId === rev.id}
                            onClick={() => handleDelete(rev.id)}
                            style={{ background: "#ef4444", border: "none", color: "#fff", borderRadius: "8px", padding: "6px 10px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId("")}
                            style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.14)", color: "#aaa", borderRadius: "8px", padding: "6px 10px", fontSize: "12px", cursor: "pointer" }}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rev.id)}
                          style={{ background: "rgba(239,68,68,0.14)", border: "1px solid rgba(239,68,68,0.3)", color: "#fca5a5", borderRadius: "8px", padding: "6px 10px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                  <p style={{ margin: 0, fontSize: "13px", color: "#e5e7eb", lineHeight: "1.55" }}>
                    {rev.comment}
                  </p>
                  {rev.adminReply && (
                    <div style={{ fontSize: "12px", color: "#c4b5fd", padding: "8px 12px", borderRadius: "8px", background: "rgba(139,92,246,0.1)" }}>
                      <strong>Reply:</strong> {rev.adminReply}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0,0,0,0.7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "560px",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#141414",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: "16px",
              padding: "22px",
              display: "grid",
              gap: "12px",
            }}
          >
            <h2 style={{ margin: 0, fontSize: "18px", fontWeight: "700" }}>
              {form.id ? "Edit Review" : "Add New Review"}
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", color: "#aaa", marginBottom: "4px" }}>Reviewer Name *</label>
                <input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} style={inputStyle} />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", color: "#aaa", marginBottom: "4px" }}>Location</label>
                <input value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} placeholder="London, UK" style={inputStyle} />
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", color: "#aaa", marginBottom: "4px" }}>Status</label>
                <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))} style={inputStyle}>
                  <option value="approved">Approved</option>
                  <option value="pending">Pending</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", color: "#aaa", marginBottom: "4px" }}>Linked Product (optional)</label>
                <select
                  value={form.productId}
                  onChange={(e) => {
                    const p = catalog.find((x) => String(x.sku || x.id || "") === e.target.value);
                    setForm((prev) => ({
                      ...prev,
                      productId: e.target.value,
                      productTitle: p?.title || "",
                      productImage: p?.image_url || "",
                    }));
                  }}
                  style={inputStyle}
                >
                  <option value="">General Store Review</option>
                  {catalog.slice(0, 120).map((p, i) => (
                    <option key={`${p.sku || p.id}-${i}`} value={String(p.sku || p.id || "")}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px", alignItems: "end" }}>
              {[
                { key: "communication", label: "Comm" },
                { key: "shipping", label: "Shipping" },
                { key: "quality", label: "Quality" },
              ].map((s) => (
                <div key={s.key}>
                  <label style={{ display: "block", fontSize: "11.5px", color: "#aaa", marginBottom: "4px" }}>{s.label}</label>
                  <select
                    value={form[s.key]}
                    onChange={(e) => setForm((p) => ({ ...p, [s.key]: Number(e.target.value) }))}
                    style={inputStyle}
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n} ★</option>
                    ))}
                  </select>
                </div>
              ))}
              <div style={{ paddingBottom: "8px", textAlign: "center", fontSize: "13px", color: "#fbbf24", fontWeight: "700" }}>
                Avg: {liveOverall.toFixed(1)}★
              </div>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "11.5px", color: "#aaa", marginBottom: "4px" }}>Review Text *</label>
              <textarea required rows={3} value={form.comment} onChange={(e) => setForm((p) => ({ ...p, comment: e.target.value }))} style={inputStyle} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "11.5px", color: "#aaa", marginBottom: "4px" }}>Admin Reply (optional)</label>
              <textarea rows={2} value={form.adminReply} onChange={(e) => setForm((p) => ({ ...p, adminReply: e.target.value }))} placeholder="Thank you for your feedback!" style={inputStyle} />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12.5px", color: "#d4d4d8" }}>
              <input
                type="checkbox"
                checked={form.verified}
                onChange={(e) => setForm((p) => ({ ...p, verified: e.target.checked }))}
              />
              Mark as Verified Buyer
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{ padding: "9px 16px", borderRadius: "9px", border: "1px solid rgba(255,255,255,0.14)", background: "transparent", color: "#ccc", cursor: "pointer" }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{ padding: "9px 18px", borderRadius: "9px", border: "none", background: "#a855f7", color: "#fff", fontWeight: "600", cursor: "pointer" }}
              >
                {saving ? "Saving..." : "Save Review"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}
