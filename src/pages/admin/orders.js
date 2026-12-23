import Head from "next/head";
import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { formatMoney } from "@/lib/wholesale";

const STATUSES = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [notice, setNotice] = useState("");

  const fetchOrders = useCallback(async () => {
    const token = localStorage.getItem("admin_token");
    if (!token) return;
    try {
      const res = await fetch("/api/admin/orders", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.orders)) {
        setOrders(data.orders);
        const init = {};
        data.orders.forEach((o) => {
          init[o.id] = {
            status: o.status || "Pending",
            trackingNumber: o.trackingNumber || "",
            carrier: o.carrier || "DHL / FedEx",
          };
        });
        setDrafts(init);
      }
    } catch (err) {
      console.error("Failed to fetch orders:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const updateDraft = (orderId, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [orderId]: { ...prev[orderId], [field]: value },
    }));
  };

  const handleSave = async (orderId) => {
    const token = localStorage.getItem("admin_token");
    const draft = drafts[orderId];
    if (!token || !draft) return;
    setSavingId(orderId);
    setNotice("");
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderId, ...draft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
      setNotice(`Updated order ${data.order.orderNumber} (${data.order.status}).`);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <AdminLayout>
      <Head>
        <title>Orders &amp; Tracking - handmadebestseller</title>
      </Head>

      <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h1 style={{ fontSize: "28px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>
              Wholesale Orders &amp; Tracking
            </h1>
            <p style={{ fontSize: "14px", color: "#aaa", margin: 0 }}>
              Manage customer wholesale orders, assign tracking numbers, and update delivery statuses. Changes appear live in the customer&rsquo;s dashboard.
            </p>
          </div>
          <button type="button" onClick={fetchOrders} style={{
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.12)",
            color: "#fff",
            borderRadius: "10px",
            padding: "10px 16px",
            fontSize: "13px",
            cursor: "pointer"
          }}>
            ↻ Refresh Orders
          </button>
        </div>

        {notice && (
          <div style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)", color: "#4ade80", padding: "12px 16px", borderRadius: "10px", fontSize: "13px" }}>
            {notice}
          </div>
        )}

        {loading ? (
          <div style={{ color: "#aaa", fontSize: "14px" }}>Loading orders...</div>
        ) : orders.length === 0 ? (
          <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "16px", padding: "48px", textAlign: "center", color: "#888" }}>
            No customer wholesale orders yet.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {orders.map((order) => {
              const d = drafts[order.id] || {
                status: order.status,
                trackingNumber: order.trackingNumber || "",
                carrier: order.carrier || "DHL / FedEx",
              };
              return (
                <div key={order.id} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "16px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
                    <div>
                      <div style={{ fontSize: "16px", fontWeight: "700", color: "#fff", display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                        <span>{order.orderNumber} · {formatMoney(order.total)}</span>
                        {order.hasIssue && (
                          <Link
                            href="/admin/support?filter=issues"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              padding: "3px 10px",
                              borderRadius: "999px",
                              fontSize: "11.5px",
                              fontWeight: "700",
                              textDecoration: "none",
                              background: order.hasOpenIssue ? "rgba(239,68,68,0.18)" : "rgba(251,191,36,0.16)",
                              color: order.hasOpenIssue ? "#fca5a5" : "#fde68a",
                              border: order.hasOpenIssue
                                ? "1px solid rgba(239,68,68,0.45)"
                                : "1px solid rgba(251,191,36,0.35)",
                            }}
                          >
                            ⚠ Issue{order.issueCount > 1 ? ` (${order.issueCount})` : ""}
                          </Link>
                        )}
                      </div>
                      <div style={{ fontSize: "12.5px", color: "#aaa", marginTop: "2px" }}>
                        {order.customerName} ({order.customerEmail}){order.businessName ? ` · ${order.businessName}` : ""}
                      </div>
                      <div style={{ fontSize: "11.5px", color: "#777", marginTop: "2px" }}>
                        {new Date(order.createdAt).toLocaleString()} · {order.promoApplied ? "7-Day $100 Welcome Offer" : "Standard $1,000 Wholesale"} · Retail value {formatMoney(order.retailTotal)}
                      </div>
                      {order.shippingAddress && (
                        <div style={{ fontSize: "11.5px", color: "#999", marginTop: "4px" }}>
                          Ship to: {order.shippingAddress}
                        </div>
                      )}
                    </div>
                  </div>

                  {order.hasIssue && (
                    <div style={{
                      background: "rgba(239,68,68,0.08)",
                      border: "1px solid rgba(239,68,68,0.28)",
                      borderRadius: "10px",
                      padding: "10px 14px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "10px",
                    }}>
                      <div style={{ fontSize: "12.5px", color: "#fecaca" }}>
                        <strong style={{ color: "#f87171" }}>Issue Ticket Opened:</strong>{" "}
                        {order.issues.map((iss) => {
                          const itemsTxt = (iss.reportedItems || [])
                            .map((it) => `${it.title}${it.sku ? ` (${it.sku})` : ""}${it.variation ? ` [${it.variation}]` : ""}`)
                            .join(", ");
                          return `${iss.status}${itemsTxt ? ` — ${itemsTxt}` : ""}`;
                        }).join(" | ")}
                      </div>
                      <Link
                        href="/admin/support?filter=issues"
                        style={{
                          fontSize: "12px",
                          fontWeight: "600",
                          color: "#fff",
                          background: "rgba(239,68,68,0.28)",
                          padding: "5px 11px",
                          borderRadius: "8px",
                          textDecoration: "none",
                        }}
                      >
                        View Issue Details →
                      </Link>
                    </div>
                  )}

                  {order.notes && (
                    <div style={{ fontSize: "12.5px", color: "#fde68a", background: "rgba(251,191,36,0.09)", border: "1px solid rgba(251,191,36,0.28)", borderRadius: "10px", padding: "8px 12px" }}>
                      <strong>Order Note:</strong> {order.notes}
                    </div>
                  )}

                  {/* Ordered items */}
                  {Array.isArray(order.items) && order.items.length > 0 && (
                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      {order.items.map((item, itemIdx) => (
                        <div key={`${item.key || item.sku || item.title}-${itemIdx}`} style={{ display: "flex", alignItems: "center", gap: "8px", background: "rgba(255,255,255,0.04)", borderRadius: "10px", padding: "6px 10px" }}>
                          {item.image_url && <img src={item.image_url} alt="" style={{ width: "32px", height: "32px", borderRadius: "6px", objectFit: "cover", background: "#fff" }} />}
                          <div style={{ fontSize: "12px", color: "#ddd" }}>
                            <div style={{ fontWeight: "600" }}>{item.title}</div>
                            <div style={{ color: "#999", fontSize: "11px" }}>
                              {item.sku ? `SKU: ${item.sku} · ` : ""}Qty {item.qty} × {formatMoney(item.wholesaleUnitPrice)}
                            </div>
                            {(item.selectedSize || item.selectedColor || item.note) && (
                              <div style={{ color: "#e9d5ff", fontSize: "11px", marginTop: "2px" }}>
                                {[
                                  item.selectedSize ? `Size: ${item.selectedSize}` : "",
                                  item.selectedColor ? `Color: ${item.selectedColor}` : "",
                                  item.note ? `Note: ${item.note}` : "",
                                ].filter(Boolean).join(" · ")}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px", alignItems: "end" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "11px", color: "#888" }}>Status</label>
                      <select
                        value={d.status}
                        onChange={(e) => updateDraft(order.id, "status", e.target.value)}
                        style={inputStyle}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "11px", color: "#888" }}>Tracking Number</label>
                      <input
                        type="text"
                        placeholder="e.g. DHL123456789"
                        value={d.trackingNumber}
                        onChange={(e) => updateDraft(order.id, "trackingNumber", e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontSize: "11px", color: "#888" }}>Carrier</label>
                      <input
                        type="text"
                        placeholder="DHL / FedEx"
                        value={d.carrier}
                        onChange={(e) => updateDraft(order.id, "carrier", e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={savingId === order.id}
                      onClick={() => handleSave(order.id)}
                      style={{
                        background: "#a855f7",
                        color: "#fff",
                        border: "none",
                        borderRadius: "10px",
                        padding: "10px 18px",
                        fontSize: "13px",
                        fontWeight: "600",
                        cursor: savingId === order.id ? "not-allowed" : "pointer",
                        height: "40px",
                      }}
                    >
                      {savingId === order.id ? "Saving..." : "Save"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

const inputStyle = {
  background: "#161616",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "10px",
  padding: "9px 12px",
  color: "#fff",
  fontSize: "13px",
  outline: "none",
  width: "100%",
  boxSizing: "border-box",
};
