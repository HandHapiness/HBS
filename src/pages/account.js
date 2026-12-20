import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState, useCallback } from "react";
import { useCustomer } from "@/context/CustomerContext";
import { formatCountdown, formatMoney, getWholesalePrice, parsePriceNumber } from "@/lib/wholesale";

const ORDER_STEPS = ["Pending", "Processing", "Shipped", "Delivered"];

const TABS = [
  { id: "cart", label: "Wholesale Cart" },
  { id: "orders", label: "Orders & Tracking" },
  { id: "watchlist", label: "Watchlist" },
  { id: "saved", label: "Saved Products" },
  { id: "support", label: "Contact Support" },
];

export default function CustomerAccountPage() {
  const router = useRouter();
  const {
    customer,
    token,
    loading,
    offerStatus,
    cartSummary,
    setAuthModalOpen,
    setAuthModalMode,
    logout,
    addToCart,
    updateCartQty,
    removeFromCart,
    toggleSaved,
    refreshCustomer,
  } = useCustomer();

  const [activeTab, setActiveTab] = useState("cart");
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [trackingOrder, setTrackingOrder] = useState(null);
  const [orderNotice, setOrderNotice] = useState("");
  const [orderError, setOrderError] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);

  const [agents, setAgents] = useState([
    { id: "sarah", name: "Sarah", role: "Wholesale & Orders Specialist", description: "Opening orders, 50% wholesale pricing, and billing help.", initials: "SR", accent: "#7c3aed", availability: "Online · Avg reply < 2h" },
    { id: "yassir", name: "Yassir", role: "Shipping & Tracking Specialist", description: "DHL / FedEx dispatch from Morocco, tracking updates, and customs.", initials: "YS", accent: "#0284c7", availability: "Online · Avg reply < 2h" },
    { id: "sufiane", name: "Sufiane", role: "Custom Orders & Artisan Lead", description: "Bespoke sizes, custom colors, bulk inquiries, and Marrakech production.", initials: "SF", accent: "#3b2314", availability: "Online · Avg reply < 3h" },
  ]);
  const [selectedAgentId, setSelectedAgentId] = useState("sarah");
  const [supportSubject, setSupportSubject] = useState("");
  const [supportMessage, setSupportMessage] = useState("");
  const [supportMessages, setSupportMessages] = useState([]);
  const [supportSending, setSupportSending] = useState(false);
  const [supportNotice, setSupportNotice] = useState("");
  const [supportError, setSupportError] = useState("");
  const [lastWhatsappUrl, setLastWhatsappUrl] = useState(null);
  const [threadReplies, setThreadReplies] = useState({});

  useEffect(() => {
    if (router.isReady && router.query.tab && TABS.some((t) => t.id === router.query.tab)) {
      setActiveTab(router.query.tab);
    }
  }, [router.isReady, router.query.tab]);

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    setOrdersLoading(true);
    try {
      const res = await fetch("/api/customer/orders", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.orders)) setOrders(data.orders);
    } catch {}
    setOrdersLoading(false);
  }, [token]);

  const fetchSupport = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch("/api/customer/support", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        if (Array.isArray(data.agents)) setAgents(data.agents);
        if (Array.isArray(data.messages)) setSupportMessages(data.messages);
      }
    } catch {}
  }, [token]);

  useEffect(() => {
    if (token) {
      fetchOrders();
      fetchSupport();
    }
  }, [token, fetchOrders, fetchSupport]);

  // Auto-sync order statuses & support replies while viewing those tabs
  useEffect(() => {
    if (!token) return;
    if (activeTab !== "orders" && activeTab !== "support") return;
    const id = setInterval(() => {
      if (activeTab === "orders") fetchOrders();
      if (activeTab === "support") fetchSupport();
    }, 8000);
    return () => clearInterval(id);
  }, [token, activeTab, fetchOrders, fetchSupport]);

  const handlePlaceOrder = async () => {
    setOrderError("");
    setOrderNotice("");
    setPlacingOrder(true);
    try {
      const res = await fetch("/api/customer/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order failed");
      await refreshCustomer();
      await fetchOrders();
      setOrderNotice(`Wholesale order ${data.order.orderNumber} placed successfully! Total: ${formatMoney(data.order.total)} (saved ${formatMoney(data.order.savings)}).`);
      setActiveTab("orders");
    } catch (err) {
      setOrderError(err.message);
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleReorder = async (orderId) => {
    setOrderError("");
    setOrderNotice("");
    try {
      const res = await fetch("/api/customer/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "reorder", orderId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reorder failed");
      await refreshCustomer();
      setOrderNotice("Items added back to your wholesale cart!");
      setActiveTab("cart");
    } catch (err) {
      setOrderError(err.message);
    }
  };

  const handleSendSupport = async (e, threadId = null, overrideAgentId = null, overrideText = null) => {
    if (e) e.preventDefault();
    setSupportError("");
    setSupportNotice("");
    setLastWhatsappUrl(null);
    setSupportSending(true);
    try {
      const msgText = overrideText !== null ? overrideText : supportMessage;
      const res = await fetch("/api/customer/support", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          agentId: overrideAgentId || selectedAgentId,
          subject: supportSubject,
          message: msgText,
          threadId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send message");
      if (threadId) {
        setThreadReplies((prev) => ({ ...prev, [threadId]: "" }));
      } else {
        setSupportSubject("");
        setSupportMessage("");
      }
      if (data.whatsappUrl) setLastWhatsappUrl(data.whatsappUrl);
      setSupportNotice(`Message sent to ${data.message.agentName}!`);
      await fetchSupport();
    } catch (err) {
      setSupportError(err.message);
    } finally {
      setSupportSending(false);
    }
  };

  const countdown = formatCountdown(offerStatus.remainingMs);
  const selectedAgent = agents.find((a) => a.id === selectedAgentId) || agents[0];

  return (
    <>
      <Head>
        <title>Buyer Dashboard - HandmadeBestSeller</title>
      </Head>

      <div style={{ minHeight: "100vh", background: "linear-gradient(180deg, #fafafa 0%, #f1efec 100%)", color: "#111", fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif" }}>
        {/* Header */}
        <header style={{ position: "sticky", top: 0, zIndex: 30, background: "rgba(255,255,255,0.88)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.07)" }}>
          <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
            <Link href="/" style={{ display: "flex", alignItems: "center", gap: "10px", textDecoration: "none", color: "#000" }}>
              <div style={{ width: "36px", height: "36px", borderRadius: "50%", overflow: "hidden", background: "#3b2314", border: "1px solid rgba(0,0,0,0.1)" }}>
                <img src="/logo.jpg" alt="HandmadeBestSeller" style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.14)" }} />
              </div>
              <div>
                <div style={{ fontSize: "13.5px", fontWeight: "700", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                  Handmade<span style={{ fontWeight: "300" }}>BestSeller</span>
                </div>
                <div style={{ fontSize: "9px", letterSpacing: "0.14em", color: "#777", textTransform: "uppercase" }}>
                  Wholesale Buyer Portal
                </div>
              </div>
            </Link>
            <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: "12.5px" }}>
              <Link href="/" style={{ color: "#444", textDecoration: "none", fontWeight: "500" }}>← Browse Products</Link>
              {customer && (
                <button type="button" onClick={logout} style={{ border: "1px solid rgba(0,0,0,0.12)", background: "#fff", color: "#333", borderRadius: "999px", padding: "6px 14px", cursor: "pointer", fontSize: "12px", fontWeight: "500" }}>
                  Sign Out
                </button>
              )}
            </div>
          </div>
        </header>

        <main style={{ maxWidth: "1100px", margin: "0 auto", padding: "32px 24px 72px" }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "80px 0", color: "#666" }}>Loading your account...</div>
          ) : !customer ? (
            <div style={{ maxWidth: "520px", margin: "48px auto", background: "#fff", borderRadius: "24px", padding: "40px", textAlign: "center", border: "1px solid rgba(0,0,0,0.07)", boxShadow: "0 12px 40px rgba(0,0,0,0.06)" }}>
              <div style={{ display: "inline-block", background: "#3b2314", color: "#f6eee6", fontSize: "11px", fontWeight: "600", padding: "5px 12px", borderRadius: "999px", marginBottom: "14px" }}>
                50% OFF WHOLESALE · 7-DAY WELCOME OFFER
              </div>
              <h1 style={{ fontSize: "26px", fontWeight: "700", margin: "0 0 10px" }}>Unlock Your Buyer Dashboard</h1>
              <p style={{ fontSize: "14px", lineHeight: "1.6", color: "#555", margin: "0 0 24px" }}>
                Create an account to unlock <strong>50% off retail wholesale pricing</strong> with a{" "}
                <strong>$100 minimum order valid for 7 days</strong> (after 7 days, the minimum becomes $1,000), track your orders, manage your watchlist, and chat with Sarah, Yassir, or Sufiane.
              </p>
              <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => { setAuthModalMode("register"); setAuthModalOpen(true); }}
                  style={{ background: "#111", color: "#fff", border: "none", borderRadius: "12px", padding: "12px 24px", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthModalMode("login"); setAuthModalOpen(true); }}
                  style={{ background: "#fff", color: "#111", border: "1px solid rgba(0,0,0,0.15)", borderRadius: "12px", padding: "12px 24px", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}
                >
                  Sign In
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
              {/* Greeting + Live 7-Day Countdown Banner */}
              <div style={{ background: offerStatus.isPromoActive ? "#3b2314" : "#27272a", color: "#fff", borderRadius: "22px", padding: "26px 28px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "20px", boxShadow: "0 12px 32px rgba(59,35,20,0.18)" }}>
                <div>
                  <div style={{ fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase", opacity: 0.8, marginBottom: "6px" }}>
                    {offerStatus.isPromoActive ? "Welcome Wholesale Offer Active · 50% Off Retail" : "Standard Wholesale Account · 50% Off Retail"}
                  </div>
                  <h1 style={{ fontSize: "24px", fontWeight: "700", margin: "0 0 6px" }}>
                    Welcome, {customer.name}
                  </h1>
                  <p style={{ margin: 0, fontSize: "13.5px", opacity: 0.9 }}>
                    {offerStatus.isPromoActive
                      ? `Minimum order is $100 during your first week (instead of $1,000).`
                      : `Your 7-day welcome offer has ended. Wholesale pricing now requires a $1,000 minimum order.`}
                  </p>
                </div>

                <div style={{ textAlign: "right", minWidth: "210px" }}>
                  <div style={{ fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.08em", opacity: 0.75, marginBottom: "4px" }}>
                    {offerStatus.isPromoActive ? "Offer Expires In" : "Current Minimum"}
                  </div>
                  <div style={{ fontFamily: "monospace", fontSize: "26px", fontWeight: "700", letterSpacing: "0.04em" }}>
                    {offerStatus.isPromoActive ? countdown.label : "$1,000"}
                  </div>
                </div>
              </div>

              {/* Quick Stats */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "12px" }}>
                <StatCard label="Wholesale Cart" value={`${cartSummary.totalQty} items`} sub={formatMoney(cartSummary.wholesaleTotal)} onClick={() => setActiveTab("cart")} />
                <StatCard label="Orders" value={orders.length} sub="Track & reorder" onClick={() => setActiveTab("orders")} />
                <StatCard label="Watchlist" value={customer.watchlist?.length || 0} sub="Tracked products" onClick={() => setActiveTab("watchlist")} />
                <StatCard label="Saved Products" value={customer.savedProducts?.length || 0} sub="Bookmarked items" onClick={() => setActiveTab("saved")} />
              </div>

              {/* Tabs */}
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", borderBottom: "1px solid rgba(0,0,0,0.08)", paddingBottom: "12px" }}>
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    style={{
                      border: "none",
                      borderRadius: "999px",
                      padding: "9px 18px",
                      fontSize: "13px",
                      fontWeight: "600",
                      cursor: "pointer",
                      background: activeTab === t.id ? "#111" : "#fff",
                      color: activeTab === t.id ? "#fff" : "#555",
                      boxShadow: activeTab === t.id ? "none" : "0 1px 4px rgba(0,0,0,0.06)",
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {orderNotice && (
                <div style={{ padding: "12px 16px", background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", borderRadius: "12px", fontSize: "13px" }}>
                  {orderNotice}
                </div>
              )}
              {orderError && (
                <div style={{ padding: "12px 16px", background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", borderRadius: "12px", fontSize: "13px" }}>
                  {orderError}
                </div>
              )}

              {/* TAB: CART */}
              {activeTab === "cart" && (
                <div style={{ background: "#fff", borderRadius: "20px", padding: "24px", border: "1px solid rgba(0,0,0,0.07)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
                    <div>
                      <h2 style={{ margin: "0 0 4px", fontSize: "18px" }}>Wholesale Cart (50% Off Retail)</h2>
                      <p style={{ margin: 0, fontSize: "13px", color: "#666" }}>
                        {cartSummary.meetsMinimum
                          ? `Unlocked! Your wholesale total meets the $${cartSummary.minOrder} minimum.`
                          : `Add ${formatMoney(cartSummary.remainingToMin)} more in wholesale value to meet the $${cartSummary.minOrder} minimum.`}
                      </p>
                    </div>
                    <div style={{ fontSize: "13px", fontWeight: "700", color: cartSummary.meetsMinimum ? "#15803d" : "#b45309" }}>
                      {cartSummary.progressPct}% of ${cartSummary.minOrder}
                    </div>
                  </div>
                  <div style={{ height: "8px", background: "#f1f1f1", borderRadius: "999px", overflow: "hidden", marginBottom: "20px" }}>
                    <div style={{ height: "100%", width: `${cartSummary.progressPct}%`, background: cartSummary.meetsMinimum ? "#22c55e" : "#d97706", transition: "width 0.3s ease" }} />
                  </div>

                  {(customer.cart || []).length === 0 ? (
                    <div style={{ textAlign: "center", padding: "40px 16px", color: "#777", fontSize: "14px" }}>
                      Your wholesale cart is empty. <Link href="/" style={{ color: "#3b2314", fontWeight: "600" }}>Browse products</Link> and click <strong>Unlock 50%</strong> to add items.
                    </div>
                  ) : (
                    <>
                      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                        {customer.cart.map((item) => {
                          const retail = parsePriceNumber(item.price);
                          const wholesale = getWholesalePrice(retail);
                          return (
                            <div key={item.key} style={{ display: "flex", gap: "14px", alignItems: "center", padding: "12px", border: "1px solid rgba(0,0,0,0.07)", borderRadius: "14px", flexWrap: "wrap" }}>
                              <img src={item.image_url} alt="" style={{ width: "64px", height: "64px", borderRadius: "10px", objectFit: "cover", background: "#f4f4f4" }} />
                              <div style={{ flex: 1, minWidth: "180px" }}>
                                <div style={{ fontSize: "14px", fontWeight: "600" }}>{item.title}</div>
                                {item.sku && <div style={{ fontSize: "11.5px", color: "#888" }}>SKU: {item.sku}</div>}
                                <div style={{ fontSize: "13px", marginTop: "4px" }}>
                                  <strong style={{ color: "#3b2314" }}>{formatMoney(wholesale)}</strong>{" "}
                                  <span style={{ color: "#999", textDecoration: "line-through", fontSize: "12px" }}>{formatMoney(retail)}</span>
                                </div>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <button type="button" onClick={() => updateCartQty(item.key, (item.qty || 1) - 1)} style={qtyBtn}>−</button>
                                <span style={{ minWidth: "24px", textAlign: "center", fontWeight: "600" }}>{item.qty || 1}</span>
                                <button type="button" onClick={() => updateCartQty(item.key, (item.qty || 1) + 1)} style={qtyBtn}>+</button>
                              </div>
                              <div style={{ fontWeight: "700", minWidth: "80px", textAlign: "right" }}>
                                {formatMoney(wholesale * (item.qty || 1))}
                              </div>
                              <button type="button" onClick={() => removeFromCart(item.key)} style={{ border: "none", background: "transparent", color: "#dc2626", fontSize: "12px", cursor: "pointer" }}>
                                Remove
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      <div style={{ marginTop: "20px", paddingTop: "16px", borderTop: "1px solid rgba(0,0,0,0.08)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
                        <div style={{ fontSize: "13.5px", color: "#555" }}>
                          Retail: <span style={{ textDecoration: "line-through" }}>{formatMoney(cartSummary.retailTotal)}</span> ·{" "}
                          <strong style={{ color: "#15803d" }}>You save {formatMoney(cartSummary.savings)}</strong>
                        </div>
                        <button
                          type="button"
                          disabled={!cartSummary.meetsMinimum || placingOrder}
                          onClick={handlePlaceOrder}
                          style={{
                            background: cartSummary.meetsMinimum ? "#111" : "#d4d4d8",
                            color: "#fff",
                            border: "none",
                            borderRadius: "12px",
                            padding: "13px 26px",
                            fontSize: "14px",
                            fontWeight: "600",
                            cursor: cartSummary.meetsMinimum && !placingOrder ? "pointer" : "not-allowed",
                          }}
                        >
                          {placingOrder ? "Placing Order..." : `Place Wholesale Order (${formatMoney(cartSummary.wholesaleTotal)})`}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* TAB: ORDERS & TRACKING */}
              {activeTab === "orders" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  {ordersLoading ? (
                    <div style={{ color: "#666", padding: "24px" }}>Loading orders...</div>
                  ) : orders.length === 0 ? (
                    <div style={{ background: "#fff", borderRadius: "20px", padding: "48px 24px", textAlign: "center", color: "#777", border: "1px solid rgba(0,0,0,0.07)" }}>
                      No wholesale orders yet. Once you place an order, you can track its shipping status, tracking number, and reorder anytime here.
                    </div>
                  ) : (
                    orders.map((order) => (
                      <div key={order.id} style={{ background: "#fff", borderRadius: "18px", padding: "20px 24px", border: "1px solid rgba(0,0,0,0.07)", display: "flex", flexDirection: "column", gap: "14px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                          <div>
                            <div style={{ fontSize: "15px", fontWeight: "700" }}>{order.orderNumber}</div>
                            <div style={{ fontSize: "12px", color: "#777" }}>
                              {new Date(order.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {order.items?.length || 0} item type(s)
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                            <span style={{ fontSize: "11.5px", fontWeight: "700", padding: "5px 11px", borderRadius: "999px", background: statusBg(order.status), color: statusColor(order.status) }}>
                              {order.status}
                            </span>
                            <span style={{ fontSize: "16px", fontWeight: "700" }}>{formatMoney(order.total)}</span>
                          </div>
                        </div>

                        <div style={{ display: "flex", gap: "10px", overflowX: "auto" }}>
                          {(order.items || []).map((item) => (
                            <div key={item.key} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 10px", background: "#f7f6f4", borderRadius: "10px", flexShrink: 0 }}>
                              {item.image_url && <img src={item.image_url} alt="" style={{ width: "36px", height: "36px", borderRadius: "6px", objectFit: "cover" }} />}
                              <div style={{ fontSize: "12px" }}>
                                <div style={{ fontWeight: "600", maxWidth: "160px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.title}</div>
                                <div style={{ color: "#666" }}>Qty {item.qty} × {formatMoney(item.wholesaleUnitPrice)}</div>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", paddingTop: "10px", borderTop: "1px solid rgba(0,0,0,0.06)" }}>
                          <div style={{ fontSize: "12.5px", color: "#555" }}>
                            <strong>Tracking:</strong>{" "}
                            {order.trackingNumber ? (
                              <span style={{ fontFamily: "monospace", background: "#f3f4f6", padding: "2px 7px", borderRadius: "6px" }}>
                                {order.trackingNumber} ({order.carrier || "Carrier"})
                              </span>
                            ) : (
                              <span style={{ color: "#888" }}>Preparing shipment (1–3 business days from Morocco)</span>
                            )}
                          </div>
                          <div style={{ display: "flex", gap: "8px" }}>
                            <button type="button" onClick={() => setTrackingOrder(order)} style={secondaryBtn}>
                              Track Order
                            </button>
                            <button type="button" onClick={() => handleReorder(order.id)} style={primaryBtn}>
                              Reorder
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB: WATCHLIST */}
              {activeTab === "watchlist" && (
                <ProductListGrid
                  items={customer.watchlist || []}
                  emptyText="Your watchlist is empty. Click the eye icon on any product to watch it here."
                  onAddToCart={(p) => addToCart(p, 1)}
                  onRemove={(p) => toggleSaved(p, "watchlist")}
                />
              )}

              {/* TAB: SAVED PRODUCTS */}
              {activeTab === "saved" && (
                <ProductListGrid
                  items={customer.savedProducts || []}
                  emptyText="You have no saved products yet. Click the heart icon on any product to save it here."
                  onAddToCart={(p) => addToCart(p, 1)}
                  onRemove={(p) => toggleSaved(p, "saved")}
                />
              )}

              {/* TAB: CONTACT SUPPORT */}
              {activeTab === "support" && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px" }}>
                  <div style={{ background: "#fff", borderRadius: "20px", padding: "24px", border: "1px solid rgba(0,0,0,0.07)" }}>
                    <h2 style={{ margin: "0 0 6px", fontSize: "18px" }}>Choose Your Support Agent</h2>
                    <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#666" }}>
                      Select who you&rsquo;d like to speak with — message them here or directly on WhatsApp.
                    </p>

                    <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "20px" }}>
                      {agents.map((agent) => {
                        const selected = agent.id === selectedAgentId;
                        const waDigits = String(agent.whatsappNumber || "").replace(/[^0-9]/g, "");
                        return (
                          <button
                            key={agent.id}
                            type="button"
                            onClick={() => setSelectedAgentId(agent.id)}
                            style={{
                              textAlign: "left",
                              display: "flex",
                              gap: "12px",
                              alignItems: "center",
                              padding: "14px",
                              borderRadius: "14px",
                              cursor: "pointer",
                              border: selected ? `2px solid ${agent.accent}` : "1px solid rgba(0,0,0,0.08)",
                              background: selected ? "#faf8f6" : "#fff",
                            }}
                          >
                            <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: agent.accent, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700", fontSize: "14px", flexShrink: 0 }}>
                              {agent.initials}
                            </div>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                <span style={{ fontSize: "14px", fontWeight: "700", color: "#111" }}>{agent.name}</span>
                                {waDigits && (
                                  <span style={{ fontSize: "10px", fontWeight: "700", background: "#dcfce7", color: "#166534", padding: "2px 7px", borderRadius: "999px" }}>
                                    WhatsApp Linked
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: "12px", fontWeight: "600", color: agent.accent }}>{agent.role}</div>
                              <div style={{ fontSize: "11.5px", color: "#666", marginTop: "2px" }}>{agent.description}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <form onSubmit={(e) => handleSendSupport(e)} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      <div style={{ fontSize: "12.5px", fontWeight: "600", color: "#333" }}>
                        Message {selectedAgent?.name}
                      </div>
                      <input
                        type="text"
                        placeholder="Subject (e.g. Tracking, Custom Size, Wholesale Order)"
                        value={supportSubject}
                        onChange={(e) => setSupportSubject(e.target.value)}
                        style={inputStyle}
                      />
                      <textarea
                        rows={4}
                        required
                        placeholder={`Write your message to ${selectedAgent?.name}...`}
                        value={supportMessage}
                        onChange={(e) => setSupportMessage(e.target.value)}
                        style={{ ...inputStyle, resize: "vertical" }}
                      />
                      {supportNotice && (
                        <div style={{ fontSize: "12.5px", color: "#15803d", background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "10px 12px", borderRadius: "10px", display: "flex", flexDirection: "column", gap: "8px" }}>
                          <span>{supportNotice}</span>
                          {lastWhatsappUrl && (
                            <a
                              href={lastWhatsappUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                background: "#16a34a",
                                color: "#fff",
                                textDecoration: "none",
                                borderRadius: "8px",
                                padding: "8px 14px",
                                fontWeight: "600",
                                fontSize: "12.5px",
                              }}
                            >
                              Send directly to {selectedAgent?.name} on WhatsApp ↗
                            </a>
                          )}
                        </div>
                      )}
                      {supportError && <div style={{ fontSize: "12.5px", color: "#b91c1c" }}>{supportError}</div>}
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <button type="submit" disabled={supportSending} style={{ ...primaryBtn, padding: "12px", flex: 1 }}>
                          {supportSending ? "Sending..." : `Send to ${selectedAgent?.name}`}
                        </button>
                        {String(selectedAgent?.whatsappNumber || "").replace(/[^0-9]/g, "") && (
                          <a
                            href={`https://wa.me/${String(selectedAgent.whatsappNumber).replace(/[^0-9]/g, "")}?text=${encodeURIComponent(`Hello ${selectedAgent.name}, I'm ${customer.name} (${customer.email}). ${supportMessage || ""}`)}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              background: "#16a34a",
                              color: "#fff",
                              textDecoration: "none",
                              borderRadius: "10px",
                              padding: "12px 16px",
                              fontSize: "12.5px",
                              fontWeight: "600",
                              display: "inline-flex",
                              alignItems: "center",
                            }}
                          >
                            WhatsApp ↗
                          </a>
                        )}
                      </div>
                    </form>
                  </div>

                  <div style={{ background: "#fff", borderRadius: "20px", padding: "24px", border: "1px solid rgba(0,0,0,0.07)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                      <h2 style={{ margin: 0, fontSize: "18px" }}>Support Chat ({supportMessages.length})</h2>
                      <button type="button" onClick={fetchSupport} style={{ ...secondaryBtn, padding: "5px 10px", fontSize: "11.5px" }}>
                        ↻ Refresh
                      </button>
                    </div>
                    {supportMessages.length === 0 ? (
                      <div style={{ color: "#777", fontSize: "13px", padding: "24px 0" }}>
                        No messages yet. Pick an agent on the left to start a conversation!
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                        {supportMessages.map((msg) => {
                          const thread = Array.isArray(msg.thread) && msg.thread.length > 0
                            ? msg.thread
                            : [
                                { id: "c0", sender: "customer", senderName: msg.customerName, text: msg.message, createdAt: msg.createdAt },
                                ...(msg.reply ? [{ id: "a0", sender: "agent", senderName: msg.agentName, text: msg.reply, createdAt: msg.repliedAt || msg.createdAt }] : []),
                              ];
                          return (
                            <div key={msg.id} style={{ border: "1px solid rgba(0,0,0,0.08)", borderRadius: "14px", padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", alignItems: "center" }}>
                                <strong style={{ color: "#3b2314" }}>{msg.subject} · Agent: {msg.agentName}</strong>
                                <span style={{
                                  fontSize: "10.5px",
                                  fontWeight: "700",
                                  padding: "2px 8px",
                                  borderRadius: "999px",
                                  background: msg.status === "Replied" ? "#dcfce7" : "#fef3c7",
                                  color: msg.status === "Replied" ? "#166534" : "#92400e",
                                }}>
                                  {msg.status}
                                </span>
                              </div>

                              <div style={{ display: "flex", flexDirection: "column", gap: "8px", background: "#f8f7f5", borderRadius: "10px", padding: "10px" }}>
                                {thread.map((t) => (
                                  <div
                                    key={t.id}
                                    style={{
                                      alignSelf: t.sender === "customer" ? "flex-end" : "flex-start",
                                      maxWidth: "82%",
                                      background: t.sender === "customer" ? "#111" : "#fff",
                                      color: t.sender === "customer" ? "#fff" : "#111",
                                      border: t.sender === "customer" ? "none" : "1px solid rgba(0,0,0,0.08)",
                                      borderRadius: "10px",
                                      padding: "8px 11px",
                                    }}
                                  >
                                    <div style={{ fontSize: "10px", opacity: 0.7, marginBottom: "2px" }}>
                                      {t.senderName} · {new Date(t.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                    </div>
                                    <div style={{ fontSize: "12.5px", lineHeight: "1.45", whiteSpace: "pre-wrap" }}>{t.text}</div>
                                  </div>
                                ))}
                              </div>

                              <div style={{ display: "flex", gap: "6px" }}>
                                <input
                                  type="text"
                                  placeholder={`Reply to ${msg.agentName}...`}
                                  value={threadReplies[msg.id] || ""}
                                  onChange={(e) => setThreadReplies((prev) => ({ ...prev, [msg.id]: e.target.value }))}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" && (threadReplies[msg.id] || "").trim()) {
                                      e.preventDefault();
                                      handleSendSupport(null, msg.id, msg.agentId, threadReplies[msg.id]);
                                    }
                                  }}
                                  style={{ ...inputStyle, padding: "8px 10px", fontSize: "12.5px" }}
                                />
                                <button
                                  type="button"
                                  disabled={supportSending || !(threadReplies[msg.id] || "").trim()}
                                  onClick={() => handleSendSupport(null, msg.id, msg.agentId, threadReplies[msg.id])}
                                  style={{ ...primaryBtn, padding: "8px 12px", fontSize: "12px" }}
                                >
                                  Send
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>

        {/* Order Tracking Modal */}
        {trackingOrder && (
          <div onClick={() => setTrackingOrder(null)} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.4)", backdropFilter: "blur(8px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: "20px", padding: "28px", maxWidth: "480px", width: "100%", boxShadow: "0 20px 60px rgba(0,0,0,0.18)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <h3 style={{ margin: 0, fontSize: "18px" }}>Track Order {trackingOrder.orderNumber}</h3>
                <button type="button" onClick={() => setTrackingOrder(null)} style={{ border: "none", background: "#f2f2f2", width: "30px", height: "30px", borderRadius: "50%", cursor: "pointer", fontSize: "18px" }}>×</button>
              </div>
              <div style={{ fontSize: "13px", color: "#555", marginBottom: "18px" }}>
                Carrier: <strong>{trackingOrder.carrier || "DHL / FedEx"}</strong><br />
                Tracking Number: <strong style={{ fontFamily: "monospace" }}>{trackingOrder.trackingNumber || "Not assigned yet"}</strong>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {ORDER_STEPS.map((step, idx) => {
                  const currentIdx = ORDER_STEPS.indexOf(trackingOrder.status);
                  const done = currentIdx >= idx;
                  return (
                    <div key={step} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <div style={{ width: "26px", height: "26px", borderRadius: "50%", background: done ? "#3b2314" : "#e5e7eb", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700" }}>
                        {done ? "✓" : idx + 1}
                      </div>
                      <span style={{ fontWeight: done ? "700" : "400", color: done ? "#111" : "#888" }}>{step}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function ProductListGrid({ items, emptyText, onAddToCart, onRemove }) {
  if (!items || items.length === 0) {
    return (
      <div style={{ background: "#fff", borderRadius: "20px", padding: "48px 24px", textAlign: "center", color: "#777", border: "1px solid rgba(0,0,0,0.07)" }}>
        {emptyText}
      </div>
    );
  }
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "16px" }}>
      {items.map((item) => {
        const retail = parsePriceNumber(item.price);
        const wholesale = getWholesalePrice(retail);
        return (
          <div key={item.key} style={{ background: "#fff", borderRadius: "16px", overflow: "hidden", border: "1px solid rgba(0,0,0,0.07)", display: "flex", flexDirection: "column" }}>
            <img src={item.image_url} alt={item.title} style={{ width: "100%", aspectRatio: "1", objectFit: "cover", background: "#f4f4f4" }} />
            <div style={{ padding: "14px", display: "flex", flexDirection: "column", gap: "6px", flex: 1 }}>
              <div style={{ fontSize: "13px", fontWeight: "600", lineHeight: "1.35" }}>{item.title}</div>
              {item.sku && <div style={{ fontSize: "10.5px", color: "#888" }}>SKU: {item.sku}</div>}
              <div style={{ fontSize: "13px" }}>
                <strong style={{ color: "#3b2314" }}>{formatMoney(wholesale)}</strong>{" "}
                <span style={{ fontSize: "11px", color: "#999", textDecoration: "line-through" }}>{formatMoney(retail)}</span>
              </div>
              <div style={{ display: "flex", gap: "6px", marginTop: "auto", paddingTop: "8px" }}>
                <button type="button" onClick={() => onAddToCart(item)} style={{ ...primaryBtn, flex: 1, padding: "8px 10px", fontSize: "12px" }}>
                  + Wholesale
                </button>
                <button type="button" onClick={() => onRemove(item)} style={{ ...secondaryBtn, padding: "8px 10px", fontSize: "12px", color: "#dc2626" }}>
                  ×
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function StatCard({ label, value, sub, onClick }) {
  return (
    <button type="button" onClick={onClick} style={{ textAlign: "left", background: "#fff", border: "1px solid rgba(0,0,0,0.07)", borderRadius: "16px", padding: "16px 18px", cursor: "pointer" }}>
      <div style={{ fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.06em", color: "#888", marginBottom: "4px" }}>{label}</div>
      <div style={{ fontSize: "24px", fontWeight: "700", color: "#111" }}>{value}</div>
      <div style={{ fontSize: "11.5px", color: "#666" }}>{sub}</div>
    </button>
  );
}

function statusBg(status) {
  if (status === "Delivered") return "#dcfce7";
  if (status === "Shipped") return "#dbeafe";
  if (status === "Processing") return "#fef3c7";
  if (status === "Cancelled") return "#fee2e2";
  return "#f3f4f6";
}

function statusColor(status) {
  if (status === "Delivered") return "#166534";
  if (status === "Shipped") return "#1e40af";
  if (status === "Processing") return "#92400e";
  if (status === "Cancelled") return "#991b1b";
  return "#374151";
}

const qtyBtn = {
  width: "28px",
  height: "28px",
  borderRadius: "8px",
  border: "1px solid rgba(0,0,0,0.12)",
  background: "#fff",
  cursor: "pointer",
  fontSize: "15px",
  fontWeight: "600",
};

const primaryBtn = {
  background: "#111",
  color: "#fff",
  border: "none",
  borderRadius: "10px",
  padding: "8px 16px",
  fontSize: "12.5px",
  fontWeight: "600",
  cursor: "pointer",
};

const secondaryBtn = {
  background: "#fff",
  color: "#111",
  border: "1px solid rgba(0,0,0,0.14)",
  borderRadius: "10px",
  padding: "8px 14px",
  fontSize: "12.5px",
  fontWeight: "500",
  cursor: "pointer",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  borderRadius: "10px",
  border: "1px solid rgba(0,0,0,0.14)",
  fontSize: "13.5px",
  outline: "none",
};
