import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useState, useCallback } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { formatMoney } from "@/lib/wholesale";

export default function AdminSupportPage() {
  const router = useRouter();
  const [messages, setMessages] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyingId, setReplyingId] = useState(null);
  const [savingAgents, setSavingAgents] = useState(false);
  const [agentFilter, setAgentFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all"); // all | issues | chats
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    if (!router.isReady) return;
    if (router.query.filter === "issues") {
      const t = setTimeout(() => setTypeFilter("issues"), 0);
      return () => clearTimeout(t);
    }
  }, [router.isReady, router.query.filter]);

  const fetchSupport = useCallback(async (includeAgents = true) => {
    const token = localStorage.getItem("admin_token");
    if (!token) return;
    try {
      const res = await fetch("/api/admin/support", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        if (includeAgents && Array.isArray(data.agents)) {
          setAgents(data.agents);
        }
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.error("Failed to fetch support:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSupport(true);
  }, [fetchSupport]);

  // Auto-refresh customer support chats every 5 seconds so new responses appear live
  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      fetchSupport(false);
    }, 5000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchSupport]);

  const handleAgentChange = (idx, field, value) => {
    setAgents((prev) => prev.map((a, i) => (i === idx ? { ...a, [field]: value } : a)));
  };

  const handleAddAgent = () => {
    setAgents((prev) => [
      ...prev,
      {
        id: `agent_${Date.now()}`,
        name: "New Agent",
        role: "Customer Support",
        description: "Wholesale & customer inquiries",
        initials: "NA",
        accent: "#3b2314",
        availability: "Online",
        whatsappNumber: "",
        whatsappApiKey: "",
      },
    ]);
  };

  const handleRemoveAgent = (idx) => {
    setAgents((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveAgents = async () => {
    const token = localStorage.getItem("admin_token");
    if (!token) return;
    setSavingAgents(true);
    setNotice("");
    setError("");
    try {
      const res = await fetch("/api/admin/support", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ agents }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save agents");
      setAgents(data.agents);
      setNotice("Support agents & WhatsApp numbers saved!");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingAgents(false);
    }
  };

  const handleSendReply = async (messageId) => {
    const text = (replyDrafts[messageId] || "").trim();
    if (!text) return;
    const token = localStorage.getItem("admin_token");
    setReplyingId(messageId);
    setNotice("");
    setError("");
    try {
      const res = await fetch("/api/admin/support", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messageId, reply: text, status: "Replied" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send reply");
      setMessages((prev) => prev.map((m) => (m.id === messageId ? data.message : m)));
      setReplyDrafts((prev) => ({ ...prev, [messageId]: "" }));
      setNotice("Reply sent to customer's support chat!");
    } catch (err) {
      setError(err.message);
    } finally {
      setReplyingId(null);
    }
  };

  const handleStatusChange = async (messageId, nextStatus) => {
    const token = localStorage.getItem("admin_token");
    if (!token) return;
    setNotice("");
    setError("");
    try {
      const res = await fetch("/api/admin/support", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messageId, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status");
      setMessages((prev) => prev.map((m) => (m.id === messageId ? data.message : m)));
      setNotice(`Ticket status updated to ${nextStatus}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const issueCount = messages.filter((m) => m.type === "issue_report").length;
  const filteredMessages = messages.filter((m) => {
    if (agentFilter !== "all" && m.agentId !== agentFilter) return false;
    if (typeFilter === "issues" && m.type !== "issue_report") return false;
    if (typeFilter === "chats" && m.type === "issue_report") return false;
    return true;
  });

  return (
    <AdminLayout>
      <Head>
        <title>Support &amp; WhatsApp - handmadebestseller</title>
      </Head>

      <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h1 style={{ fontSize: "28px", fontWeight: "700", color: "#fff", margin: "0 0 6px" }}>
              Support Inbox &amp; WhatsApp Agents
            </h1>
            <p style={{ fontSize: "14px", color: "#aaa", margin: 0 }}>
              Link each agent&rsquo;s WhatsApp number and reply directly to customer support chats.
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => setAutoRefresh((prev) => !prev)}
              style={{
                background: autoRefresh ? "rgba(34,197,94,0.14)" : "rgba(255,255,255,0.06)",
                border: autoRefresh ? "1px solid rgba(34,197,94,0.35)" : "1px solid rgba(255,255,255,0.12)",
                color: autoRefresh ? "#4ade80" : "#aaa",
                borderRadius: "10px",
                padding: "9px 14px",
                fontSize: "12.5px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              {autoRefresh ? "● Live Auto-Refresh (5s)" : "○ Auto-Refresh Paused"}
            </button>
            <button type="button" onClick={() => fetchSupport(true)} style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "#fff",
              borderRadius: "10px",
              padding: "10px 16px",
              fontSize: "13px",
              cursor: "pointer"
            }}>
              ↻ Refresh
            </button>
            {lastUpdated && (
              <span style={{ fontSize: "11.5px", color: "#777" }}>
                Updated {lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </span>
            )}
          </div>
        </div>

        {notice && (
          <div style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)", color: "#4ade80", padding: "12px 16px", borderRadius: "10px", fontSize: "13px" }}>
            {notice}
          </div>
        )}
        {error && (
          <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: "#f87171", padding: "12px 16px", borderRadius: "10px", fontSize: "13px" }}>
            {error}
          </div>
        )}

        {/* Agents WhatsApp Configuration */}
        <section style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "18px", padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
            <div>
              <h2 style={{ fontSize: "18px", fontWeight: "700", color: "#fff", margin: "0 0 4px" }}>
                Agent WhatsApp Configuration
              </h2>
              <p style={{ fontSize: "12.5px", color: "#999", margin: 0 }}>
                When a buyer picks an agent, they can send directly to that agent&rsquo;s WhatsApp (and optionally trigger automatic server-side WhatsApp push via CallMeBot API key).
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button type="button" onClick={handleAddAgent} style={{
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "#fff",
                borderRadius: "10px",
                padding: "9px 14px",
                fontSize: "12.5px",
                cursor: "pointer"
              }}>
                + Add Agent
              </button>
              <button type="button" onClick={handleSaveAgents} disabled={savingAgents} style={{
                background: "#a855f7",
                border: "none",
                color: "#fff",
                borderRadius: "10px",
                padding: "9px 18px",
                fontSize: "13px",
                fontWeight: "600",
                cursor: savingAgents ? "not-allowed" : "pointer"
              }}>
                {savingAgents ? "Saving..." : "Save Agents"}
              </button>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "14px" }}>
            {agents.map((agent, idx) => {
              const waDigits = String(agent.whatsappNumber || "").replace(/[^0-9]/g, "");
              return (
                <div key={agent.id || idx} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "14px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <div style={{ width: "34px", height: "34px", borderRadius: "50%", background: agent.accent || "#3b2314", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700", fontSize: "12px" }}>
                        {agent.initials || agent.name?.slice(0, 2).toUpperCase()}
                      </div>
                      <input
                        type="text"
                        value={agent.name}
                        onChange={(e) => handleAgentChange(idx, "name", e.target.value)}
                        style={{ ...inputStyle, fontWeight: "700", padding: "6px 10px" }}
                      />
                    </div>
                    {agents.length > 1 && (
                      <button type="button" onClick={() => handleRemoveAgent(idx)} style={{ background: "rgba(239,68,68,0.12)", border: "none", color: "#f87171", borderRadius: "6px", padding: "4px 8px", cursor: "pointer", fontSize: "12px" }}>
                        Remove
                      </button>
                    )}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={labelStyle}>Role / Specialty</label>
                    <input
                      type="text"
                      value={agent.role}
                      onChange={(e) => handleAgentChange(idx, "role", e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label style={labelStyle}>WhatsApp Number (with country code)</label>
                      {waDigits && (
                        <a
                          href={`https://wa.me/${waDigits}`}
                          target="_blank"
                          rel="noreferrer"
                          style={{ fontSize: "11px", color: "#4ade80", textDecoration: "none" }}
                        >
                          Test WhatsApp ↗
                        </a>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="+212708040530"
                      value={agent.whatsappNumber || ""}
                      onChange={(e) => handleAgentChange(idx, "whatsappNumber", e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={labelStyle}>CallMeBot API Key (optional auto-push)</label>
                    <input
                      type="text"
                      placeholder="Optional silent WhatsApp push key"
                      value={agent.whatsappApiKey || ""}
                      onChange={(e) => handleAgentChange(idx, "whatsappApiKey", e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Customer Support Messages Inbox */}
        <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <h2 style={{ fontSize: "18px", fontWeight: "700", color: "#fff", margin: 0 }}>
                Customer Support &amp; Issue Reports ({filteredMessages.length})
              </h2>
              <div style={{ display: "flex", gap: "6px" }}>
                {[
                  { id: "all", label: `All (${messages.length})` },
                  { id: "issues", label: `Issue Reports (${issueCount})` },
                  { id: "chats", label: `Chats (${messages.length - issueCount})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTypeFilter(f.id)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "8px",
                      border: "1px solid rgba(255,255,255,0.12)",
                      background: typeFilter === f.id ? "#a855f7" : "rgba(255,255,255,0.04)",
                      color: "#fff",
                      fontSize: "12px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <select
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              style={{ ...inputStyle, width: "auto", minWidth: "180px" }}
            >
              <option value="all">All Agents</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          {loading ? (
            <div style={{ color: "#aaa", fontSize: "14px" }}>Loading support chats...</div>
          ) : filteredMessages.length === 0 ? (
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "16px", padding: "40px", textAlign: "center", color: "#888" }}>
              No customer support messages yet.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {filteredMessages.map((msg) => {
                const isIssue = msg.type === "issue_report";
                const thread = Array.isArray(msg.thread) && msg.thread.length > 0
                  ? msg.thread
                  : [
                      { id: "c0", sender: "customer", senderName: msg.customerName, text: msg.message, createdAt: msg.createdAt },
                      ...(msg.reply ? [{ id: "a0", sender: "agent", senderName: msg.agentName, text: msg.reply, createdAt: msg.repliedAt || msg.createdAt }] : []),
                    ];
                return (
                  <div
                    key={msg.id}
                    style={{
                      background: isIssue ? "rgba(239,68,68,0.04)" : "rgba(255,255,255,0.02)",
                      border: isIssue ? "1px solid rgba(239,68,68,0.28)" : "1px solid rgba(255,255,255,0.08)",
                      borderRadius: "16px",
                      padding: "20px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                      <div>
                        <div style={{ fontSize: "15px", fontWeight: "700", color: "#fff", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          {isIssue && (
                            <span style={{ fontSize: "11px", fontWeight: "700", padding: "3px 9px", borderRadius: "999px", background: "rgba(239,68,68,0.2)", color: "#fca5a5", border: "1px solid rgba(239,68,68,0.35)" }}>
                              ISSUE REPORT
                            </span>
                          )}
                          <span>{msg.subject}</span>
                          <span style={{ color: "#c084fc", fontSize: "13px" }}>· Agent: {msg.agentName}</span>
                        </div>
                        <div style={{ fontSize: "12px", color: "#aaa", marginTop: "3px" }}>
                          From: <strong style={{ color: "#eee" }}>{msg.customerName}</strong> ({msg.customerEmail})
                          {msg.customerPhone ? ` · Phone: ${msg.customerPhone}` : ""}
                          {msg.customerBusinessName ? ` · ${msg.customerBusinessName}` : ""}
                        </div>
                        {msg.customerShippingAddress && (
                          <div style={{ fontSize: "11.5px", color: "#999", marginTop: "2px" }}>
                            Shipping Address: {msg.customerShippingAddress}
                          </div>
                        )}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <select
                          value={msg.status || "Open"}
                          onChange={(e) => handleStatusChange(msg.id, e.target.value)}
                          style={{
                            ...inputStyle,
                            width: "auto",
                            padding: "5px 10px",
                            fontSize: "12px",
                            fontWeight: "600",
                            color: msg.status === "Resolved" || msg.status === "Replied" ? "#4ade80" : "#fbbf24",
                          }}
                        >
                          <option value="Open">Open</option>
                          <option value="In Review">In Review</option>
                          <option value="Replied">Replied</option>
                          <option value="Resolved">Resolved</option>
                        </select>
                      </div>
                    </div>

                    {isIssue && (
                      <div style={{ background: "rgba(0,0,0,0.35)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
                        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", fontSize: "12.5px", color: "#ddd" }}>
                          <span><strong>Order #:</strong> {msg.orderNumber || "—"}</span>
                          <span><strong>Order Total:</strong> {formatMoney(msg.orderTotal || 0)}</span>
                          <span><strong>Order Status:</strong> {msg.orderStatus || "Delivered"}</span>
                        </div>

                        {Array.isArray(msg.reportedItems) && msg.reportedItems.length > 0 && (
                          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                            <div style={{ fontSize: "11.5px", color: "#aaa", fontWeight: "600", textTransform: "uppercase" }}>
                              Reported Items ({msg.reportedItems.length})
                            </div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                              {msg.reportedItems.map((it, idx) => (
                                <div key={idx} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "9px", padding: "8px 11px", fontSize: "12px", color: "#eee" }}>
                                  <div style={{ fontWeight: "600" }}>{it.title}</div>
                                  <div style={{ fontSize: "11px", color: "#bbb", marginTop: "2px" }}>
                                    SKU: <code style={{ color: "#e9d5ff" }}>{it.sku || "N/A"}</code> · Variation: <strong style={{ color: "#fde68a" }}>{it.variation}</strong>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.explanation && (
                          <div>
                            <div style={{ fontSize: "11.5px", color: "#aaa", fontWeight: "600", textTransform: "uppercase", marginBottom: "4px" }}>
                              Return / Issue Explanation ({msg.explanation.length} characters)
                            </div>
                            <div style={{ fontSize: "13px", lineHeight: "1.55", color: "#f5f5f5", background: "rgba(255,255,255,0.03)", padding: "10px 12px", borderRadius: "8px", whiteSpace: "pre-wrap" }}>
                              {msg.explanation}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Chat thread */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", background: "rgba(0,0,0,0.25)", borderRadius: "12px", padding: "12px" }}>
                      {thread.map((t) => (
                        <div
                          key={t.id}
                          style={{
                            alignSelf: t.sender === "agent" ? "flex-end" : "flex-start",
                            maxWidth: "80%",
                            background: t.sender === "agent" ? "rgba(168,85,247,0.22)" : "rgba(255,255,255,0.07)",
                            borderRadius: "10px",
                            padding: "8px 12px",
                          }}
                        >
                          <div style={{ fontSize: "10.5px", color: "#bbb", marginBottom: "2px" }}>
                            {t.senderName} · {new Date(t.createdAt).toLocaleString()}
                          </div>
                          <div style={{ fontSize: "13px", color: "#fff", whiteSpace: "pre-wrap" }}>{t.text}</div>
                        </div>
                      ))}
                    </div>

                    {/* Reply box */}
                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <input
                        type="text"
                        placeholder={`Reply as ${msg.agentName} to ${msg.customerName}...`}
                        value={replyDrafts[msg.id] || ""}
                        onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSendReply(msg.id);
                          }
                        }}
                        style={inputStyle}
                      />
                      <button
                        type="button"
                        disabled={replyingId === msg.id || !(replyDrafts[msg.id] || "").trim()}
                        onClick={() => handleSendReply(msg.id)}
                        style={{
                          background: "#a855f7",
                          color: "#fff",
                          border: "none",
                          borderRadius: "10px",
                          padding: "10px 18px",
                          fontSize: "13px",
                          fontWeight: "600",
                          cursor: replyingId === msg.id ? "not-allowed" : "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {replyingId === msg.id ? "Sending..." : "Send Reply"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}

const labelStyle = {
  fontSize: "11px",
  color: "#999",
};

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
