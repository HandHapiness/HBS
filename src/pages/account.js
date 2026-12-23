// src/pages/account.js
import Head from "next/head";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/router";
import { useCustomer } from "@/context/CustomerContext";
import { formatMoney, getWholesalePrice } from "@/lib/wholesale";

export default function AccountPage() {
  const router = useRouter();
  const {
    customer,
    loading,
    orders,
    offerStatus,
    cartSummary,
    logout,
    openUnlockWholesale,
    toggleSaved,
    addToCart,
    setCartDrawerOpen,
    confirmStripeOrder,
  } = useCustomer();

  const [tab, setTab] = useState("saved"); // saved | watchlist | orders
  const [checkoutNotice, setCheckoutNotice] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const confirmedSessionRef = useRef(null);

  useEffect(() => {
    if (!router.isReady) return;
    if (["saved", "watchlist", "orders"].includes(router.query.tab)) {
      setTab(String(router.query.tab));
    }
    if (router.query.checkout === "canceled") {
      setCheckoutError("Stripe checkout was canceled. Your cart items are still saved.");
    }
  }, [router.isReady, router.query.tab, router.query.checkout]);

  useEffect(() => {
    if (!router.isReady || !customer) return;
    const { checkout, session_id } = router.query;
    if (checkout === "success" && session_id && confirmedSessionRef.current !== session_id) {
      confirmedSessionRef.current = String(session_id);
      setConfirmingPayment(true);
      setCheckoutError("");
      confirmStripeOrder(String(session_id))
        .then((order) => {
          setTab("orders");
          setCheckoutNotice(
            `Payment confirmed via Stripe! Wholesale order ${order?.orderNumber || ""} has been placed.`
          );
          router.replace("/account?tab=orders", undefined, { shallow: true });
        })
        .catch((err) => {
          setCheckoutError(err.message || "Could not verify Stripe payment.");
        })
        .finally(() => {
          setConfirmingPayment(false);
        });
    }
  }, [router, router.isReady, router.query, customer, confirmStripeOrder]);

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f7f5f2", fontFamily: "'Helvetica Neue', Arial, sans-serif", color: "#555" }}>
        Loading account...
      </div>
    );
  }

  if (!customer) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", background: "#f7f5f2", padding: "24px", textAlign: "center", fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
        <Head><title>Wholesale Account — handmadebestseller</title></Head>
        <h1 style={{ margin: 0, fontSize: "24px", color: "#111" }}>Wholesale Account</h1>
        <p style={{ margin: 0, fontSize: "14px", color: "#666", maxWidth: "380px" }}>
          Sign in or register to unlock 50% off wholesale pricing, saved lists, watchlist, and order tracking.
        </p>
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            type="button"
            onClick={() => openUnlockWholesale(null)}
            style={{ background: "#3b2314", color: "#fff", border: "none", borderRadius: "10px", padding: "12px 22px", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}
          >
            Sign In / Unlock 50% Off
          </button>
          <Link href="/" style={{ background: "#fff", border: "1px solid #ddd", borderRadius: "10px", padding: "12px 18px", fontSize: "14px", color: "#111", textDecoration: "none" }}>
            Back to Store
          </Link>
        </div>
      </div>
    );
  }

  const savedList = customer.savedProducts || [];
  const watchList = customer.watchlist || [];

  return (
    <div style={{ minHeight: "100vh", background: "#f7f5f2", fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", color: "#111" }}>
      <Head><title>My Wholesale Account — handmadebestseller</title></Head>

      {/* Top Bar */}
      <header style={{ background: "#fff", borderBottom: "1px solid rgba(0,0,0,0.08)", padding: "16px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: "10px", textDecoration: "none", color: "#111" }}>
            <img src="/logo.jpg" alt="Logo" style={{ width: "36px", height: "36px", borderRadius: "50%", objectFit: "cover" }} />
            <span style={{ fontWeight: "700", fontSize: "14px", letterSpacing: "0.08em" }}>HANDMADEBESTSELLER</span>
          </Link>
          <span style={{ color: "#bbb" }}>/</span>
          <span style={{ fontSize: "13px", color: "#666" }}>Account</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Link href="/" style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #e5e5e5", textDecoration: "none", color: "#111", fontSize: "13px" }}>
            ← Storefront
          </Link>
          <button
            type="button"
            onClick={() => { logout(); router.push("/"); }}
            style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid rgba(220,38,38,0.25)", background: "rgba(220,38,38,0.06)", color: "#dc2626", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
          >
            Sign Out
          </button>
        </div>
      </header>

      <main style={{ maxWidth: "1040px", margin: "0 auto", padding: "28px 20px 80px" }}>
        {confirmingPayment && (
          <div style={{ background: "#fef3c7", border: "1px solid #fde68a", color: "#92400e", padding: "14px 18px", borderRadius: "12px", fontSize: "13.5px", fontWeight: "600", marginBottom: "18px" }}>
            Verifying your Stripe payment...
          </div>
        )}
        {checkoutNotice && (
          <div style={{ background: "#dcfce7", border: "1px solid #86efac", color: "#166534", padding: "14px 18px", borderRadius: "12px", fontSize: "13.5px", fontWeight: "600", marginBottom: "18px" }}>
            {checkoutNotice}
          </div>
        )}
        {checkoutError && (
          <div style={{ background: "#fee2e2", border: "1px solid #fca5a5", color: "#991b1b", padding: "14px 18px", borderRadius: "12px", fontSize: "13.5px", fontWeight: "600", marginBottom: "18px" }}>
            {checkoutError}
          </div>
        )}

        {/* Welcome & Offer Banner */}
        <div style={{ background: "#fff", borderRadius: "18px", border: "1px solid rgba(0,0,0,0.07)", padding: "24px", marginBottom: "22px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
          <div>
            <h1 style={{ margin: "0 0 4px", fontSize: "22px", fontWeight: "700" }}>
              Welcome, {customer.name}
            </h1>
            <div style={{ fontSize: "13px", color: "#666" }}>
              {customer.businessName ? `${customer.businessName} · ` : ""}{customer.email}
            </div>
            <div style={{
              display: "inline-block",
              marginTop: "10px",
              padding: "5px 12px",
              borderRadius: "999px",
              fontSize: "12px",
              fontWeight: "600",
              background: offerStatus.isPromoActive ? "#fef3c7" : "#f3f4f6",
              color: offerStatus.isPromoActive ? "#92400e" : "#444",
            }}>
              {offerStatus.isPromoActive
                ? `Welcome Offer Active: 50% off with $${offerStatus.minOrder} min (${offerStatus.daysLeft}d left)`
                : `Wholesale Pricing: 50% off ($${offerStatus.standardMinOrder || offerStatus.minOrder} minimum order)`}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "11px", color: "#888", textTransform: "uppercase" }}>Wholesale Cart</div>
              <div style={{ fontSize: "18px", fontWeight: "700" }}>
                {cartSummary.totalQty} items · {formatMoney(cartSummary.wholesaleTotal ?? cartSummary.subtotal ?? 0)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              style={{ background: "#3b2314", color: "#fff", border: "none", borderRadius: "10px", padding: "11px 18px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
            >
              Open Cart →
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: "8px", marginBottom: "20px", flexWrap: "wrap" }}>
          {[
            { id: "saved", label: `Saved Products (${savedList.length})` },
            { id: "watchlist", label: `Watchlist (${watchList.length})` },
            { id: "orders", label: `Orders & Tracking (${orders.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              style={{
                padding: "10px 18px",
                borderRadius: "10px",
                border: tab === t.id ? "none" : "1px solid #e5e5e5",
                background: tab === t.id ? "#111" : "#fff",
                color: tab === t.id ? "#fff" : "#444",
                fontSize: "13.5px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Saved or Watchlist Grid */}
        {(tab === "saved" || tab === "watchlist") && (
          <ProductListGrid
            items={tab === "saved" ? savedList : watchList}
            emptyMessage={
              tab === "saved"
                ? "No saved products yet. Click the heart icon on any product in the showcase."
                : "Your watchlist is empty. Click the eye icon on any product to watch it."
            }
            onRemove={async (item) => {
              setCheckoutError("");
              try {
                await toggleSaved(item, tab === "saved" ? "saved" : "watchlist");
              } catch (err) {
                setCheckoutError(err.message || "Could not remove item.");
              }
            }}
            onAddToCart={async (item) => {
              setCheckoutError("");
              try {
                await addToCart(item, 1);
                setCartDrawerOpen(true);
              } catch (err) {
                setCheckoutError(err.message || "Could not add item to cart.");
              }
            }}
          />
        )}

        {/* Orders & Tracking */}
        {tab === "orders" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {orders.length === 0 ? (
              <div style={{ background: "#fff", borderRadius: "14px", padding: "36px", textAlign: "center", color: "#666", fontSize: "14px" }}>
                You haven&apos;t placed any wholesale orders yet.
              </div>
            ) : (
              orders.map((o) => (
                <div key={o.id} style={{ background: "#fff", borderRadius: "14px", border: "1px solid rgba(0,0,0,0.07)", padding: "20px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px", paddingBottom: "12px", borderBottom: "1px solid #f0f0f0" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "15px" }}>Order {o.orderNumber}</strong>
                      <span style={{ padding: "3px 10px", borderRadius: "999px", fontSize: "11px", fontWeight: "700", background: "#f3e8ff", color: "#7e22ce", textTransform: "uppercase" }}>
                        {o.status}
                      </span>
                      {o.paymentStatus === "paid" && (
                        <span style={{ padding: "3px 10px", borderRadius: "999px", fontSize: "11px", fontWeight: "700", background: "#dcfce7", color: "#166534" }}>
                          Paid · Stripe
                        </span>
                      )}
                      <div style={{ fontSize: "12px", color: "#777", width: "100%", marginTop: "4px" }}>
                        Placed {new Date(o.createdAt).toLocaleString()} · {o.totalQty} items · {formatMoney(o.subtotal)}
                      </div>
                    </div>
                    {o.trackingNumber && (
                      <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "8px 12px", borderRadius: "8px", fontSize: "12.5px", color: "#166534" }}>
                        Tracking ({o.carrier || "Carrier"}): <strong>{o.trackingNumber}</strong>
                      </div>
                    )}
                  </div>

                  {o.shippingAddress && (
                    <div style={{ fontSize: "12.5px", color: "#555", marginBottom: "8px" }}>
                      <strong>Ship to:</strong> {o.shippingAddress}
                    </div>
                  )}
                  {o.notes && (
                    <div style={{ fontSize: "12.5px", color: "#3b2314", background: "#fffaf5", border: "1px solid rgba(59,35,20,0.16)", borderRadius: "8px", padding: "7px 10px", marginBottom: "10px" }}>
                      <strong>Order Note:</strong> {o.notes}
                    </div>
                  )}

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                    {(o.items || []).map((it, idx) => (
                      <div key={idx} style={{ display: "flex", alignItems: "center", gap: "8px", background: "#fafafa", border: "1px solid #eee", padding: "6px 10px", borderRadius: "8px", fontSize: "12px" }}>
                        {it.image_url && <img src={it.image_url} alt="" style={{ width: "32px", height: "32px", borderRadius: "6px", objectFit: "cover" }} />}
                        <div>
                          <div>{it.title} × {it.qty}</div>
                          {(it.selectedSize || it.selectedColor || it.note) && (
                            <div style={{ fontSize: "11px", color: "#666", marginTop: "2px" }}>
                              {[
                                it.selectedSize ? `Size: ${it.selectedSize}` : "",
                                it.selectedColor ? `Color: ${it.selectedColor}` : "",
                                it.note ? `Note: ${it.note}` : "",
                              ].filter(Boolean).join(" · ")}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function ProductListGrid({ items, emptyMessage, onRemove, onAddToCart }) {
  if (!items || items.length === 0) {
    return (
      <div style={{ background: "#fff", borderRadius: "14px", padding: "36px", textAlign: "center", color: "#666", fontSize: "14px" }}>
        {emptyMessage}
      </div>
    );
  }
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "16px" }}>
      {items.map((item, idx) => {
        const wholesale = getWholesalePrice(item.price || item.retailPrice);
        return (
          <div key={`${item.sku || item.title}-${idx}`} style={{ background: "#fff", borderRadius: "14px", border: "1px solid rgba(0,0,0,0.07)", overflow: "hidden", display: "flex", flexDirection: "column" }}>
            <div style={{ aspectRatio: "1", background: "#f4f4f4" }}>
              {item.image_url && <img src={item.image_url} alt={item.title} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
            </div>
            <div style={{ padding: "14px", display: "flex", flexDirection: "column", gap: "8px", flex: 1 }}>
              <div style={{ fontSize: "13.5px", fontWeight: "600", color: "#111" }}>{item.title}</div>
              <div style={{ fontSize: "13px" }}>
                <strong style={{ color: "#3b2314" }}>{formatMoney(wholesale)}</strong>
                {item.price && <span style={{ textDecoration: "line-through", color: "#999", marginLeft: "6px", fontSize: "12px" }}>{item.price}</span>}
              </div>
              <div style={{ display: "flex", gap: "8px", marginTop: "auto", paddingTop: "6px" }}>
                <button
                  type="button"
                  onClick={() => onAddToCart(item)}
                  style={{ flex: 1, background: "#3b2314", color: "#fff", border: "none", borderRadius: "8px", padding: "8px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                >
                  + Add to Cart
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(item)}
                  style={{ background: "#f3f3f3", border: "none", borderRadius: "8px", padding: "8px 10px", fontSize: "12px", color: "#555", cursor: "pointer" }}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}