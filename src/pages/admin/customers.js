// src/pages/admin/customers.js
import Head from "next/head";
import { useEffect, useState, useCallback, useMemo } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { formatMoney } from "@/lib/wholesale";

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const fetchCustomers = useCallback(async () => {
    const token = localStorage.getItem("admin_token");
    if (!token) return;
    setError("");
    try {
      const res = await fetch("/api/admin/customers", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load customers");
      setCustomers(Array.isArray(data.customers) ? data.customers : []);
    } catch (err) {
      setError(err.message || "Failed to load customers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchCustomers();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      [c.name, c.email, c.phone, c.shippingAddress, c.businessName]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [customers, search]);

  const totals = useMemo(() => {
    return customers.reduce(
      (acc, c) => {
        acc.totalOrders += c.ordersCount || 0;
        acc.totalVolume += c.totalSpent || 0;
        acc.totalUnits += c.totalUnits || 0;
        if ((c.ordersCount || 0) > 0) acc.buyers += 1;
        return acc;
      },
      { totalOrders: 0, totalVolume: 0, totalUnits: 0, buyers: 0 }
    );
  }, [customers]);

  return (
    <AdminLayout>
      <Head>
        <title>Customers - handmadebestseller</title>
      </Head>

      <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h1 style={{ fontSize: "28px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>
              Customers Directory
            </h1>
            <p style={{ fontSize: "14px", color: "#aaa", margin: 0 }}>
              View registered wholesale buyers, contact details, shipping addresses, orders count, and total volume ordered.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchCustomers}
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "#fff",
              borderRadius: "10px",
              padding: "10px 16px",
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            ↻ Refresh Customers
          </button>
        </div>

        {/* KPI Cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
          <div style={statCardStyle}>
            <div style={statLabelStyle}>Total Customers</div>
            <div style={statValueStyle}>{customers.length}</div>
          </div>
          <div style={statCardStyle}>
            <div style={statLabelStyle}>Customers With Orders</div>
            <div style={statValueStyle}>{totals.buyers}</div>
          </div>
          <div style={statCardStyle}>
            <div style={statLabelStyle}>Total Orders</div>
            <div style={statValueStyle}>{totals.totalOrders}</div>
          </div>
          <div style={statCardStyle}>
            <div style={statLabelStyle}>Total Volume Ordered</div>
            <div style={{ ...statValueStyle, color: "#4ade80" }}>
              {formatMoney(totals.totalVolume)}
            </div>
            <div style={{ fontSize: "12px", color: "#888", marginTop: "4px" }}>
              {totals.totalUnits} units ordered
            </div>
          </div>
        </div>

        {/* Search */}
        <div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name, email, phone, or shipping address..."
            style={{
              width: "100%",
              maxWidth: "460px",
              boxSizing: "border-box",
              background: "#161616",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: "10px",
              padding: "10px 14px",
              color: "#fff",
              fontSize: "13.5px",
              outline: "none",
            }}
          />
        </div>

        {error && (
          <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: "#f87171", padding: "12px 16px", borderRadius: "10px", fontSize: "13px" }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ color: "#aaa", fontSize: "14px" }}>Loading customers...</div>
        ) : filteredCustomers.length === 0 ? (
          <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "16px", padding: "48px", textAlign: "center", color: "#888" }}>
            {search ? "No customers match your search." : "No registered customers yet."}
          </div>
        ) : (
          <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "16px", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "780px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.08)", textAlign: "left" }}>
                  <th style={thStyle}>Name</th>
                  <th style={thStyle}>Email</th>
                  <th style={thStyle}>Phone (Optional)</th>
                  <th style={thStyle}>Shipping Address</th>
                  <th style={thStyle}>Orders</th>
                  <th style={thStyle}>Volume Ordered</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => (
                  <tr key={c.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                    <td style={tdStyle}>
                      <div style={{ fontWeight: "600", color: "#fff" }}>{c.name || "—"}</div>
                      {c.businessName && (
                        <div style={{ fontSize: "11.5px", color: "#c084fc", marginTop: "2px" }}>
                          {c.businessName}
                        </div>
                      )}
                      {c.issueCount > 0 && (
                        <span style={{
                          display: "inline-block",
                          marginTop: "4px",
                          fontSize: "10px",
                          fontWeight: "700",
                          padding: "2px 7px",
                          borderRadius: "999px",
                          background: "rgba(239,68,68,0.16)",
                          color: "#fca5a5",
                          border: "1px solid rgba(239,68,68,0.3)",
                        }}>
                          {c.issueCount} Issue{c.issueCount > 1 ? "s" : ""}
                        </span>
                      )}
                    </td>
                    <td style={tdStyle}>
                      <span style={{ color: "#ddd" }}>{c.email}</span>
                    </td>
                    <td style={tdStyle}>
                      <span style={{ color: c.phone ? "#ddd" : "#666" }}>
                        {c.phone || "—"}
                      </span>
                    </td>
                    <td style={{ ...tdStyle, maxWidth: "260px" }}>
                      <span style={{ color: c.shippingAddress ? "#ddd" : "#666", lineHeight: "1.45" }}>
                        {c.shippingAddress || "—"}
                      </span>
                    </td>
                    <td style={tdStyle}>
                      <span style={{
                        display: "inline-block",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        fontSize: "12px",
                        fontWeight: "700",
                        background: c.ordersCount > 0 ? "rgba(168,85,247,0.18)" : "rgba(255,255,255,0.05)",
                        color: c.ordersCount > 0 ? "#d8b4fe" : "#777",
                      }}>
                        {c.ordersCount}
                      </span>
                    </td>
                    <td style={tdStyle}>
                      <div style={{ fontWeight: "700", color: c.totalSpent > 0 ? "#4ade80" : "#888" }}>
                        {formatMoney(c.totalSpent)}
                      </div>
                      <div style={{ fontSize: "11px", color: "#888", marginTop: "2px" }}>
                        {c.totalUnits} unit{c.totalUnits === 1 ? "" : "s"}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

const statCardStyle = {
  background: "rgba(255,255,255,0.02)",
  border: "1px solid rgba(255,255,255,0.06)",
  borderRadius: "14px",
  padding: "18px 20px",
};

const statLabelStyle = {
  fontSize: "11.5px",
  color: "#888",
  fontWeight: "600",
  textTransform: "uppercase",
  marginBottom: "6px",
};

const statValueStyle = {
  fontSize: "28px",
  fontWeight: "700",
  color: "#fff",
};

const thStyle = {
  padding: "14px 16px",
  fontSize: "11.5px",
  fontWeight: "600",
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  color: "#888",
};

const tdStyle = {
  padding: "14px 16px",
  fontSize: "13px",
  verticalAlign: "top",
};
