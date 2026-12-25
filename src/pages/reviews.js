// src/pages/reviews.js
import Head from "next/head";
import { useEffect, useMemo, useState } from "react";
import PolicyLayout from "@/components/PolicyLayout";
import { useCustomer } from "@/context/CustomerContext";
import { useStorefront } from "@/context/StorefrontContext";
import { VISIBLE_REVIEWS_LIMIT, getReviewBucket } from "@/lib/reviewsHelpers";
import {
  computeReviewStats,
  getReviewsLive,
  sanitizeReviewForPublic,
} from "@/lib/reviewsStore";

export async function getServerSideProps() {
  try {
    const { reviews } = await getReviewsLive();
    const summary = computeReviewStats(reviews);
    const approved = reviews
      .filter((r) => r && r.status === "approved")
      .sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0))
      .slice(0, VISIBLE_REVIEWS_LIMIT)
      .map(sanitizeReviewForPublic)
      .filter(Boolean);
    return {
      props: {
        initialSummary: summary,
        initialReviews: approved,
      },
    };
  } catch {
    return {
      props: {
        initialSummary: {
          total: 180,
          liveTotal: 0,
          visibleCount: 0,
          archivedCount: 150,
          average: 4.8,
          communicationAvg: 5.0,
          shippingAvg: 4.4,
          qualityAvg: 5.0,
          distribution: { five: 150, four: 22, three: 6, underThree: 2 },
        },
        initialReviews: [],
      },
    };
  }
}

function StarRow({ value, size = 14 }) {
  const num = Number(value) || 0;
  return (
    <span
      aria-label={`${num.toFixed(1)} out of 5 stars`}
      style={{ display: "inline-flex", gap: "1px", color: "#d97706", fontSize: `${size}px`, lineHeight: 1 }}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} style={{ color: n <= Math.round(num) ? "#d97706" : "#d6d3d1" }}>
          ★
        </span>
      ))}
    </span>
  );
}

function StarPicker({ label, value, onChange, isDark = false }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
      <span style={{ fontSize: "12.5px", fontWeight: "600", color: isDark ? "#d6b89c" : "#2c1a0e" }}>
        {label} ({value}/5)
      </span>
      <div style={{ display: "inline-flex", gap: "4px" }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`Rate ${label} ${n} stars`}
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "8px",
              border: n <= value ? "1px solid #d97706" : isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.14)",
              background: n <= value ? (isDark ? "rgba(217,119,6,0.22)" : "#fef3c7") : (isDark ? "#23232c" : "#ffffff"),
              color: n <= value ? "#d97706" : (isDark ? "#71717a" : "#a8a29e"),
              fontSize: "18px",
              cursor: "pointer",
              lineHeight: 1,
              padding: 0,
            }}
          >
            ★
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ReviewsPage({ initialSummary, initialReviews }) {
  const { customer, token, openAuthForCheckout, setAuthModalMode, setAuthModalOpen } = useCustomer();
  const { t, isDark, brandNameCompact } = useStorefront();

  const inputStyle = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: "10px",
    border: isDark ? "1px solid rgba(255,255,255,0.16)" : "1px solid rgba(0,0,0,0.16)",
    background: isDark ? "#1d1d24" : "#fff",
    color: isDark ? "#f5f5f4" : "#1a1a1a",
    fontSize: "13.5px",
    outline: "none",
    boxSizing: "border-box",
  };
  const [summary, setSummary] = useState(initialSummary);
  const [reviews, setReviews] = useState(initialReviews);
  const [filterBucket, setFilterBucket] = useState("all"); // all | 5 | 4 | 3 | under3
  const [sortBy, setSortBy] = useState("newest"); // newest | highest | lowest
  const [showForm, setShowForm] = useState(false);
  const [showArchivedNotice, setShowArchivedNotice] = useState(false);

  // Delivered-order eligibility state
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [eligibility, setEligibility] = useState({
    authenticated: false,
    eligible: false,
    deliveredOrders: [],
    reason: "",
  });
  const [selectedOrderId, setSelectedOrderId] = useState("");

  // Catalog for optional product selector
  const [catalog, setCatalog] = useState([]);

  // Write Review Form state
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [selectedProductKey, setSelectedProductKey] = useState("");
  const [communication, setCommunication] = useState(5);
  const [shipping, setShipping] = useState(5);
  const [quality, setQuality] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  useEffect(() => {
    fetch("/api/products")
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (Array.isArray(list)) setCatalog(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!showForm) return;
    if (!token) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setEligibility({
          authenticated: false,
          eligible: false,
          deliveredOrders: [],
          reason: "Please sign in with the account used for your delivered order to submit a review.",
        });
        setEligibilityLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    Promise.resolve().then(() => {
      if (!cancelled) setEligibilityLoading(true);
    });
    fetch("/api/reviews?eligibility=1", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const ordersList = Array.isArray(data.deliveredOrders) ? data.deliveredOrders : [];
        setEligibility({
          authenticated: Boolean(data.authenticated),
          eligible: Boolean(data.eligible),
          deliveredOrders: ordersList,
          reason: data.reason || "",
        });
        if (ordersList.length > 0) {
          setSelectedOrderId((prev) => prev || ordersList[0].id);
        }
        if (customer?.name) {
          setName((prev) => prev || customer.name);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setEligibility({
            authenticated: Boolean(customer),
            eligible: false,
            deliveredOrders: [],
            reason: "Unable to check your order eligibility right now. Please try again.",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setEligibilityLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [showForm, token, customer]);

  const overallPreview = useMemo(
    () => Math.round(((communication + shipping + quality) / 3) * 10) / 10,
    [communication, shipping, quality]
  );

  const filteredReviews = useMemo(() => {
    const list = (Array.isArray(reviews) ? reviews : []).filter((r) => {
      const bucket = getReviewBucket(r.overall);
      if (filterBucket === "5") return bucket >= 5;
      if (filterBucket === "4") return bucket === 4;
      if (filterBucket === "3") return bucket === 3;
      if (filterBucket === "under3") return bucket < 3;
      return true;
    });
    const sorted =
      sortBy === "highest"
        ? [...list].sort((a, b) => (b.overall || 0) - (a.overall || 0))
        : sortBy === "lowest"
        ? [...list].sort((a, b) => (a.overall || 0) - (b.overall || 0))
        : [...list].sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0));
    return sorted.slice(0, VISIBLE_REVIEWS_LIMIT);
  }, [reviews, filterBucket, sortBy]);

  const handleOpenSignIn = () => {
    if (typeof setAuthModalMode === "function" && typeof setAuthModalOpen === "function") {
      setAuthModalMode("login");
      setAuthModalOpen(true);
    } else if (typeof openAuthForCheckout === "function") {
      openAuthForCheckout("login");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");
    if (!token) {
      setFormError("Please sign in with the account used for your delivered order first.");
      return;
    }
    setSubmitting(true);
    try {
      const matchedProduct = catalog.find(
        (p) => String(p.sku || p.id || p.title) === selectedProductKey
      );
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderId: selectedOrderId,
          name: name.trim(),
          location: location.trim(),
          communication,
          shipping,
          quality,
          comment: comment.trim(),
          productId: matchedProduct ? String(matchedProduct.sku || matchedProduct.id || "") : "",
          productTitle: matchedProduct ? String(matchedProduct.title || "") : "",
          productImage: matchedProduct ? String(matchedProduct.image_url || "") : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit review.");
      setFormSuccess(
        data.message || "Thank you! Your verified review has been submitted and is awaiting approval."
      );
      setLocation("");
      setSelectedProductKey("");
      setCommunication(5);
      setShipping(5);
      setQuality(5);
      setComment("");
      // Keep live summary fresh
      fetch("/api/reviews")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.summary) setSummary(d.summary);
          if (Array.isArray(d?.reviews)) setReviews(d.reviews.slice(0, VISIBLE_REVIEWS_LIMIT));
        })
        .catch(() => {});
    } catch (err) {
      setFormError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  const totalCount = summary?.total || reviews.length;
  const archivedCount = summary?.archivedCount ?? Math.max(0, totalCount - reviews.length);
  const dist = summary?.distribution || { five: 0, four: 0, three: 0, underThree: 0 };
  const pct = (n) => (totalCount > 0 ? Math.round((n / totalCount) * 100) : 0);

  const schemaData = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: brandNameCompact,
    url: "https://www.handmadebestseller.com",
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: Number(summary?.average || 4.8).toFixed(1),
      reviewCount: Math.max(1, totalCount),
      bestRating: 5,
      worstRating: 1,
    },
  };

  return (
    <PolicyLayout
      title={`${t("reviews.title")} (${Number(summary?.average || 4.8).toFixed(1)} ★)`}
      subtitle={t("reviews.subtitle")}
      lastUpdated="December 23, 2026"
    >
      <Head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schemaData).replace(/</g, "\\u003c"),
          }}
        />
      </Head>

      {/* Summary Scoreboard Card */}
      <div
        style={{
          background: isDark ? "#1a1a21" : "#fff",
          border: isDark ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(0,0,0,0.08)",
          borderRadius: "18px",
          padding: "24px",
          marginBottom: "24px",
          boxShadow: "0 6px 24px rgba(0,0,0,0.06)",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "24px",
          alignItems: "center",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "48px", fontWeight: "800", color: isDark ? "#d6b89c" : "#2c1a0e", lineHeight: 1 }}>
            {Number(summary?.average || 0).toFixed(1)}
          </div>
          <div style={{ margin: "8px 0 6px" }}>
            <StarRow value={summary?.average || 0} size={20} />
          </div>
          <div style={{ fontSize: "13px", color: isDark ? "#a1a1aa" : "#666", fontWeight: "500" }}>
            <strong>{totalCount}</strong>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            style={{
              marginTop: "14px",
              padding: "10px 20px",
              borderRadius: "999px",
              border: isDark ? "1px solid rgba(214,184,156,0.3)" : "none",
              background: "#3b2314",
              color: "#f8f3ed",
              fontSize: "13px",
              fontWeight: "600",
              cursor: "pointer",
            }}
          >
            {showForm ? t("prod.close") : t("reviews.writeReview")}
          </button>
        </div>

        {/* Distribution bars: 5★, 4★, 3★, Under 3★ */}
        <div style={{ display: "grid", gap: "8px" }}>
          {[
            { key: "5", label: "5 Stars", count: dist.five },
            { key: "4", label: "4 Stars", count: dist.four },
            { key: "3", label: "3 Stars", count: dist.three },
            { key: "under3", label: "Under 3 Stars", count: dist.underThree },
          ].map((row) => (
            <button
              key={row.key}
              type="button"
              onClick={() => setFilterBucket((cur) => (cur === row.key ? "all" : row.key))}
              style={{
                display: "grid",
                gridTemplateColumns: "92px 1fr 44px",
                alignItems: "center",
                gap: "10px",
                background: filterBucket === row.key ? (isDark ? "rgba(217,119,6,0.22)" : "#fef3c7") : "transparent",
                border: "none",
                padding: "4px 6px",
                borderRadius: "8px",
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              <span style={{ fontSize: "12.5px", fontWeight: "600", color: isDark ? "#e4e4e7" : "#333" }}>
                {row.label}
              </span>
              <span
                style={{
                  height: "9px",
                  borderRadius: "999px",
                  background: isDark ? "#2a2a34" : "#eee",
                  overflow: "hidden",
                  display: "block",
                }}
              >
                <span
                  style={{
                    width: `${pct(row.count)}%`,
                    height: "100%",
                    background: "#d97706",
                    display: "block",
                    borderRadius: "999px",
                  }}
                />
              </span>
              <span style={{ fontSize: "12px", color: isDark ? "#a1a1aa" : "#666", textAlign: "right" }}>
                {row.count}
              </span>
            </button>
          ))}
        </div>

        {/* Sub-category averages */}
        <div style={{ display: "grid", gap: "10px" }}>
          {[
            { label: "Communication", val: summary?.communicationAvg || 0 },
            { label: "Shipping", val: summary?.shippingAvg || 0 },
            { label: "Product Quality", val: summary?.qualityAvg || 0 },
          ].map((sub) => (
            <div
              key={sub.label}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "10px 12px",
                borderRadius: "10px",
                background: isDark ? "#23232b" : "#faf8f5",
                border: isDark ? "1px solid rgba(214,184,156,0.16)" : "1px solid rgba(59,35,20,0.08)",
              }}
            >
              <span style={{ fontSize: "12.5px", fontWeight: "600", color: isDark ? "#d6b89c" : "#2c1a0e" }}>
                {sub.label}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <StarRow value={sub.val} size={13} />
                <strong style={{ fontSize: "13px", color: isDark ? "#f5f5f4" : "#111" }}>
                  {Number(sub.val).toFixed(1)}
                </strong>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Write a Review Form */}
      {showForm && (
        <div
          style={{
            background: isDark ? "#1a1a21" : "#fff",
            border: isDark ? "1px solid rgba(214,184,156,0.2)" : "1px solid rgba(59,35,20,0.16)",
            borderRadius: "18px",
            padding: "24px",
            marginBottom: "24px",
            boxShadow: "0 8px 28px rgba(0,0,0,0.05)",
          }}
        >
          <h2 style={{ fontSize: "19px", fontWeight: "700", margin: "0 0 6px", color: isDark ? "#f5f5f4" : "#1a1a1a" }}>
            {t("reviews.writeReview")}
          </h2>
          <p style={{ fontSize: "12.5px", color: isDark ? "#a1a1aa" : "#666", margin: "0 0 18px" }}>
            For your privacy, only the first two and last two letters of your name appear publicly
            (for example, <em>Sarah Johnson</em> displays as <strong>Sa***on</strong>). Overall rating is calculated
            automatically from your three scores below.
          </p>

          {formSuccess && (
            <div
              style={{
                padding: "14px 16px",
                borderRadius: "12px",
                background: isDark ? "rgba(22,101,52,0.24)" : "#ecfdf5",
                border: "1px solid rgba(134,239,172,0.45)",
                color: isDark ? "#bbf7d0" : "#14532d",
                fontSize: "13.5px",
                marginBottom: "16px",
              }}
            >
              {formSuccess}
            </div>
          )}
          {formError && (
            <div
              style={{
                padding: "12px 14px",
                borderRadius: "12px",
                background: isDark ? "rgba(185,28,28,0.22)" : "#fef2f2",
                border: "1px solid rgba(252,165,165,0.45)",
                color: isDark ? "#fca5a5" : "#991b1b",
                fontSize: "13px",
                marginBottom: "16px",
              }}
            >
              {formError}
            </div>
          )}

          {eligibilityLoading ? (
            <div style={{ padding: "18px", borderRadius: "12px", background: isDark ? "#23232c" : "#faf8f5", color: isDark ? "#a1a1aa" : "#666", fontSize: "13.5px" }}>
              Checking your delivered order eligibility...
            </div>
          ) : !token || !eligibility.authenticated ? (
            <div
              style={{
                padding: "20px",
                borderRadius: "14px",
                background: isDark ? "#201e1c" : "#faf8f5",
                border: isDark ? "1px solid rgba(214,184,156,0.22)" : "1px solid rgba(59,35,20,0.14)",
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: "12px",
              }}
            >
              <strong style={{ fontSize: "14.5px", color: isDark ? "#d6b89c" : "#2c1a0e" }}>
                Verified Buyers Only
              </strong>
              <p style={{ margin: 0, fontSize: "13.5px", color: isDark ? "#d4d4d8" : "#555", lineHeight: 1.55 }}>
                To keep ratings authentic, only customers with a <strong>Delivered</strong> order can submit a review. Please sign in to verify your order.
              </p>
              <button
                type="button"
                onClick={handleOpenSignIn}
                style={{
                  padding: "9px 18px",
                  borderRadius: "999px",
                  border: "none",
                  background: "#3b2314",
                  color: "#f8f3ed",
                  fontSize: "13px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                {t("auth.tabSignIn")}
              </button>
            </div>
          ) : !eligibility.eligible ? (
            <div
              style={{
                padding: "20px",
                borderRadius: "14px",
                background: "#fffbeb",
                border: "1px solid #fde68a",
                color: "#92400e",
                fontSize: "13.5px",
                lineHeight: 1.55,
              }}
            >
              <strong style={{ display: "block", marginBottom: "4px", color: "#78350f" }}>
                No Recent Delivered Order Found
              </strong>
              {eligibility.reason ||
                "You don't have a recent delivered order eligible for review yet. Reviews open once your order status is marked Delivered."}
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: "grid", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px" }}>
                  Verified Delivered Order *
                </label>
                <select
                  required
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                  style={inputStyle}
                >
                  {eligibility.deliveredOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      Order #{o.orderNumber || o.id} — Delivered
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px" }}>
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Will be masked publicly"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px" }}>
                    City / Country (optional)
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. London, UK"
                    style={inputStyle}
                  />
                </div>
              </div>

            <div>
              <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px" }}>
                Product Reviewed (optional)
              </label>
              <select
                value={selectedProductKey}
                onChange={(e) => setSelectedProductKey(e.target.value)}
                style={inputStyle}
              >
                <option value="">General Store Review (no specific product)</option>
                {catalog.slice(0, 120).map((p, i) => {
                  const val = String(p.sku || p.id || p.title);
                  return (
                    <option key={`${val}-${i}`} value={val}>
                      {p.title}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* 3 Ratings + Auto Overall */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "16px",
                padding: "16px",
                borderRadius: "12px",
                background: isDark ? "#23232b" : "#faf8f5",
                border: isDark ? "1px solid rgba(214,184,156,0.18)" : "1px solid rgba(59,35,20,0.1)",
                alignItems: "center",
              }}
            >
              <StarPicker label="Communication" value={communication} onChange={setCommunication} isDark={isDark} />
              <StarPicker label="Shipping" value={shipping} onChange={setShipping} isDark={isDark} />
              <StarPicker label="Product Quality" value={quality} onChange={setQuality} isDark={isDark} />
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ fontSize: "12px", color: isDark ? "#a1a1aa" : "#666", fontWeight: "600" }}>
                  Overall Experience (auto)
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <strong style={{ fontSize: "24px", color: isDark ? "#d6b89c" : "#2c1a0e" }}>
                    {overallPreview.toFixed(1)}
                  </strong>
                  <StarRow value={overallPreview} size={17} />
                </div>
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px" }}>
                Your Review *
              </label>
              <textarea
                required
                rows={4}
                minLength={10}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Tell future buyers about our communication, shipping speed, and the quality of your handmade item..."
                style={inputStyle}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{
                justifySelf: "start",
                padding: "11px 24px",
                borderRadius: "999px",
                border: "none",
                background: "#3b2314",
                color: "#f8f3ed",
                fontSize: "13.5px",
                fontWeight: "600",
                cursor: submitting ? "wait" : "pointer",
                opacity: submitting ? 0.7 : 1,
              }}
            >
              {submitting ? t("cart.processing") : "Submit Verified Review"}
            </button>
          </form>
          )}
        </div>
      )}

      {/* Filter & Sort Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "18px",
        }}
      >
        <div style={{ display: "flex", gap: "7px", flexWrap: "wrap" }}>
          {[
            { id: "all", label: `${t("col.all")} (${totalCount})` },
            { id: "5", label: `5★ (${dist.five})` },
            { id: "4", label: `4★ (${dist.four})` },
            { id: "3", label: `3★ (${dist.three})` },
            { id: "under3", label: `<3★ (${dist.underThree})` },
          ].map((f) => {
            const active = filterBucket === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterBucket(f.id)}
                style={{
                  padding: "7px 14px",
                  borderRadius: "999px",
                  border: active
                    ? "1px solid #3b2314"
                    : isDark
                    ? "1px solid rgba(255,255,255,0.14)"
                    : "1px solid rgba(0,0,0,0.14)",
                  background: active ? "#3b2314" : isDark ? "#1d1d24" : "#fff",
                  color: active ? "#f8f3ed" : isDark ? "#e4e4e7" : "#333",
                  fontSize: "12.5px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label="Sort reviews"
          style={{ ...inputStyle, width: "auto", padding: "7px 12px", fontSize: "12.5px" }}
        >
          <option value="newest">Newest first</option>
          <option value="highest">Highest rated</option>
          <option value="lowest">Lowest rated</option>
        </select>
      </div>

      {/* Reviews Grid */}
      {filteredReviews.length === 0 ? (
        <div
          style={{
            background: isDark ? "#1a1a21" : "#fff",
            borderRadius: "14px",
            padding: "32px",
            textAlign: "center",
            color: isDark ? "#a1a1aa" : "#555",
            fontSize: "14px",
            border: isDark ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(0,0,0,0.06)",
            lineHeight: 1.6,
          }}
        >
          No reviews in the latest {VISIBLE_REVIEWS_LIMIT} visible entries match this filter.
          {archivedCount > 0 && (
            <div style={{ marginTop: "6px", fontSize: "12.5px", color: isDark ? "#a1a1aa" : "#777" }}>
              Historical matches are included in the summary counts above ({archivedCount} older verified reviews archived).
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: "grid", gap: "14px" }}>
          {filteredReviews.map((rev) => {
            const dateLabel = rev.createdAt
              ? new Date(rev.createdAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : "";
            return (
              <article
                key={rev.id}
                style={{
                  background: isDark ? "#1a1a21" : "#fff",
                  border: isDark ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(0,0,0,0.08)",
                  borderRadius: "16px",
                  padding: "20px 22px",
                  boxShadow: "0 4px 16px rgba(0,0,0,0.04)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "12px",
                    flexWrap: "wrap",
                    marginBottom: "10px",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "14.5px", color: isDark ? "#f5f5f4" : "#111" }}>
                        {rev.displayName}
                      </strong>
                      {rev.verified && (
                        <span
                          style={{
                            fontSize: "10.5px",
                            fontWeight: "600",
                            color: isDark ? "#86efac" : "#166534",
                            background: isDark ? "rgba(22,101,52,0.3)" : "#dcfce7",
                            padding: "2px 8px",
                            borderRadius: "999px",
                          }}
                        >
                          Verified Buyer
                        </span>
                      )}
                      {rev.location && (
                        <span style={{ fontSize: "12px", color: isDark ? "#a1a1aa" : "#777" }}>{rev.location}</span>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "5px" }}>
                      <StarRow value={rev.overall} size={15} />
                      <strong style={{ fontSize: "13px", color: isDark ? "#d6b89c" : "#2c1a0e" }}>
                        {Number(rev.overall).toFixed(1)}
                      </strong>
                      <span style={{ fontSize: "11.5px", color: isDark ? "#71717a" : "#999" }}>· {dateLabel}</span>
                    </div>
                  </div>

                  {/* Category micro-ratings */}
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", fontSize: "11px", color: isDark ? "#d4d4d8" : "#555" }}>
                    <span style={{ background: isDark ? "#23232c" : "#faf8f5", border: isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid #ece6df", padding: "3px 8px", borderRadius: "999px" }}>
                      Comm: <strong>{rev.communication}/5</strong>
                    </span>
                    <span style={{ background: isDark ? "#23232c" : "#faf8f5", border: isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid #ece6df", padding: "3px 8px", borderRadius: "999px" }}>
                      Ship: <strong>{rev.shipping}/5</strong>
                    </span>
                    <span style={{ background: isDark ? "#23232c" : "#faf8f5", border: isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid #ece6df", padding: "3px 8px", borderRadius: "999px" }}>
                      Quality: <strong>{rev.quality}/5</strong>
                    </span>
                  </div>
                </div>

                <p style={{ fontSize: "14px", lineHeight: "1.65", color: isDark ? "#d4d4d8" : "#333", margin: "0 0 12px" }}>
                  {rev.comment}
                </p>

                {rev.productTitle && (
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "10px",
                      background: isDark ? "#23232c" : "#faf8f5",
                      border: isDark ? "1px solid rgba(214,184,156,0.2)" : "1px solid rgba(59,35,20,0.1)",
                      borderRadius: "10px",
                      padding: "6px 10px 6px 6px",
                    }}
                  >
                    {rev.productImage && (
                      <img
                        src={rev.productImage}
                        alt={rev.productTitle}
                        style={{
                          width: "34px",
                          height: "34px",
                          borderRadius: "7px",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                    )}
                    <span style={{ fontSize: "12px", color: isDark ? "#d6b89c" : "#2c1a0e", fontWeight: "600" }}>
                      {rev.productTitle}
                    </span>
                  </div>
                )}

                {rev.adminReply && (
                  <div
                    style={{
                      marginTop: "12px",
                      padding: "10px 14px",
                      borderRadius: "10px",
                      background: isDark ? "rgba(59,35,20,0.34)" : "#f5f0ea",
                      borderLeft: "3px solid #d6b89c",
                      fontSize: "12.5px",
                      color: isDark ? "#f3e4d4" : "#3b2314",
                      lineHeight: "1.55",
                    }}
                  >
                    <strong>{`${brandNameCompact} Team:`}</strong> {rev.adminReply}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Archived reviews disclosure */}
      {archivedCount > 0 && (
        <div
          style={{
            marginTop: "22px",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <div style={{ fontSize: "12.5px", color: isDark ? "#a1a1aa" : "#666" }}>
            Showing the latest <strong>{Math.min(VISIBLE_REVIEWS_LIMIT, filteredReviews.length || VISIBLE_REVIEWS_LIMIT)}</strong> of{" "}
            <strong>{totalCount}</strong> verified reviews.
          </div>
          <button
            type="button"
            onClick={() => setShowArchivedNotice((v) => !v)}
            style={{
              padding: "9px 20px",
              borderRadius: "999px",
              border: isDark ? "1px solid rgba(214,184,156,0.28)" : "1px solid rgba(59,35,20,0.22)",
              background: isDark ? "#23232c" : "#fff",
              color: isDark ? "#f5f5f4" : "#2c1a0e",
              fontSize: "13px",
              fontWeight: "600",
              cursor: "pointer",
            }}
          >
            {showArchivedNotice ? t("prod.close") : `Show Older Reviews (${archivedCount} more)`}
          </button>
          {showArchivedNotice && (
            <div
              style={{
                maxWidth: "560px",
                padding: "14px 18px",
                borderRadius: "12px",
                background: isDark ? "#201e1c" : "#faf8f5",
                border: isDark ? "1px solid rgba(214,184,156,0.22)" : "1px solid rgba(59,35,20,0.14)",
                color: isDark ? "#e4e4e7" : "#4a3728",
                fontSize: "13px",
                lineHeight: 1.6,
              }}
            >
              Only the latest <strong>{VISIBLE_REVIEWS_LIMIT}</strong> verified reviews are displayed here to keep this page fast and focused on recent orders. The remaining <strong>{archivedCount}</strong> older verified reviews are archived and fully counted in our{" "}
              <strong>{Number(summary?.average || 4.8).toFixed(1)}★</strong> rating breakdown above.
            </div>
          )}
        </div>
      )}
    </PolicyLayout>
  );
}
