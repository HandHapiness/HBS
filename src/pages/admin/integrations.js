// src/pages/admin/integrations.js
import Head from "next/head";
import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";

const TABS = [
  { id: "payments", label: "Payment Gateways", icon: "💳" },
  { id: "notifications", label: "SMTP & Telegram", icon: "🔔" },
  { id: "seo", label: "SEO, GMC & AI Search", icon: "🔎" },
  { id: "social", label: "Instagram & Pinterest", icon: "📣" },
];

const cardStyle = {
  background: "rgba(255,255,255,0.03)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "16px",
  padding: "22px",
  marginBottom: "20px",
};

const labelStyle = {
  display: "block",
  fontSize: "12px",
  fontWeight: "600",
  color: "#d4d4d8",
  marginBottom: "6px",
};

const inputStyle = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: "10px",
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(0,0,0,0.45)",
  color: "#f5f5f5",
  fontSize: "13px",
  outline: "none",
  boxSizing: "border-box",
};

const hintStyle = {
  fontSize: "11px",
  color: "#9ca3af",
  marginTop: "5px",
  lineHeight: "1.45",
};

const btnPrimary = {
  background: "linear-gradient(135deg, #9333ea 0%, #6366f1 100%)",
  color: "#fff",
  border: "none",
  borderRadius: "10px",
  padding: "10px 18px",
  fontSize: "13px",
  fontWeight: "600",
  cursor: "pointer",
};

const btnSecondary = {
  background: "rgba(255,255,255,0.08)",
  color: "#f5f5f5",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "10px",
  padding: "9px 14px",
  fontSize: "12.5px",
  fontWeight: "600",
  cursor: "pointer",
};

export default function AdminIntegrationsPage() {
  const [activeTab, setActiveTab] = useState("payments");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [settings, setSettings] = useState(null);

  // Editable form state (never holds pre-filled secret values)
  const [stripe, setStripe] = useState({
    enabled: false,
    mode: "live",
    currency: "usd",
    publishableKey: "",
    secretKey: "",
    webhookSecret: "",
  });
  const [paypal, setPaypal] = useState({
    enabled: false,
    mode: "live",
    currency: "USD",
    clientId: "",
    clientSecret: "",
  });
  const [smtp, setSmtp] = useState({
    enabled: false,
    host: "",
    port: 587,
    secure: false,
    username: "",
    password: "",
    fromName: "HandmadeBestSeller",
    fromEmail: "contact@handmadebestseller.com",
    adminEmails: [],
  });
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [testEmailTarget, setTestEmailTarget] = useState("");

  const [telegram, setTelegram] = useState({
    enabled: false,
    botToken: "",
    chatId: "",
  });

  const [instagram, setInstagram] = useState({
    enabled: false,
    autoPostOnCreate: false,
    businessAccountId: "",
    accessToken: "",
    captionTemplate: "",
  });

  const [pinterest, setPinterest] = useState({
    enabled: false,
    autoPostOnCreate: false,
    boardId: "",
    accessToken: "",
    baseUrl: "https://www.handmadebestseller.com",
  });

  const [seo, setSeo] = useState({
    siteTitle: "",
    metaDescription: "",
    shortTailKeywords: "",
    longTailKeywords: "",
    h1: "",
    h2: "",
    h3: "",
    canonicalBaseUrl: "https://www.handmadebestseller.com",
    ogImage: "/logo.jpg",
    aiSummary: "",
    faqs: [],
  });

  const [gmc, setGmc] = useState({
    enabled: true,
    defaultBrand: "HandmadeBestSeller",
    defaultCondition: "new",
    defaultGoogleCategory: "Apparel & Accessories > Shoes",
    currency: "USD",
    country: "US",
    includeAllByDefault: false,
  });

  const hydrateFromResponse = (s) => {
    setSettings(s);
    setStripe({
      enabled: Boolean(s.stripe?.enabled),
      mode: s.stripe?.mode === "test" ? "test" : "live",
      currency: s.stripe?.currency || "usd",
      publishableKey: s.stripe?.publishableKey || "",
      secretKey: "",
      webhookSecret: "",
    });
    setPaypal({
      enabled: Boolean(s.paypal?.enabled),
      mode: s.paypal?.mode === "sandbox" ? "sandbox" : "live",
      currency: s.paypal?.currency || "USD",
      clientId: s.paypal?.clientId || "",
      clientSecret: "",
    });
    setSmtp({
      enabled: Boolean(s.smtp?.enabled),
      host: s.smtp?.host || "",
      port: Number(s.smtp?.port || 587),
      secure: Boolean(s.smtp?.secure),
      username: s.smtp?.username || "",
      password: "",
      fromName: s.smtp?.fromName || "HandmadeBestSeller",
      fromEmail: s.smtp?.fromEmail || "contact@handmadebestseller.com",
      adminEmails: Array.isArray(s.smtp?.adminEmails) ? s.smtp.adminEmails : [],
    });
    setTelegram({
      enabled: Boolean(s.telegram?.enabled),
      botToken: "",
      chatId: s.telegram?.chatId || "",
    });
    setInstagram({
      enabled: Boolean(s.instagram?.enabled),
      autoPostOnCreate: Boolean(s.instagram?.autoPostOnCreate),
      businessAccountId: s.instagram?.businessAccountId || "",
      accessToken: "",
      captionTemplate: s.instagram?.captionTemplate || "",
    });
    setPinterest({
      enabled: Boolean(s.pinterest?.enabled),
      autoPostOnCreate: Boolean(s.pinterest?.autoPostOnCreate),
      boardId: s.pinterest?.boardId || "",
      accessToken: "",
      baseUrl: s.pinterest?.baseUrl || "https://www.handmadebestseller.com",
    });
    setSeo({
      siteTitle: s.seo?.siteTitle || "",
      metaDescription: s.seo?.metaDescription || "",
      shortTailKeywords: s.seo?.shortTailKeywords || "",
      longTailKeywords: s.seo?.longTailKeywords || "",
      h1: s.seo?.h1 || "",
      h2: s.seo?.h2 || "",
      h3: s.seo?.h3 || "",
      canonicalBaseUrl: s.seo?.canonicalBaseUrl || "https://www.handmadebestseller.com",
      ogImage: s.seo?.ogImage || "/logo.jpg",
      aiSummary: s.seo?.aiSummary || "",
      faqs: Array.isArray(s.seo?.faqs) ? s.seo.faqs : [],
    });
    setGmc({
      enabled: Boolean(s.gmc?.enabled),
      defaultBrand: s.gmc?.defaultBrand || "HandmadeBestSeller",
      defaultCondition: s.gmc?.defaultCondition || "new",
      defaultGoogleCategory: s.gmc?.defaultGoogleCategory || "Apparel & Accessories > Shoes",
      currency: s.gmc?.currency || "USD",
      country: s.gmc?.country || "US",
      includeAllByDefault: s.gmc?.includeAllByDefault === true,
    });
  };

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) return;
    fetch("/api/admin/integrations", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then((res) => res.json().then((d) => ({ ok: res.ok, d })))
      .then(({ ok, d }) => {
        if (!ok) throw new Error(d.error || "Failed to load integrations");
        if (d.settings) hydrateFromResponse(d.settings);
      })
      .catch((err) => setError(err.message || "Load failed"))
      .finally(() => setLoading(false));
  }, []);

  const savePayload = async (payload, message = "Settings saved securely.") => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const token = localStorage.getItem("admin_token");
      const res = await fetch("/api/admin/integrations", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      if (data.settings) hydrateFromResponse(data.settings);
      setNotice(message);
    } catch (err) {
      setError(err.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleSavePayments = () => {
    const stripeBody = {
      enabled: stripe.enabled,
      mode: stripe.mode,
      currency: stripe.currency.trim().toLowerCase(),
      publishableKey: stripe.publishableKey.trim(),
    };
    if (stripe.secretKey.trim()) stripeBody.secretKey = stripe.secretKey.trim();
    if (stripe.webhookSecret.trim()) stripeBody.webhookSecret = stripe.webhookSecret.trim();

    const paypalBody = {
      enabled: paypal.enabled,
      mode: paypal.mode,
      currency: paypal.currency.trim().toUpperCase(),
      clientId: paypal.clientId.trim(),
    };
    if (paypal.clientSecret.trim()) paypalBody.clientSecret = paypal.clientSecret.trim();

    savePayload(
      { stripe: stripeBody, paypal: paypalBody },
      "Payment gateway settings saved and encrypted."
    );
  };

  const handleSaveNotifications = () => {
    const smtpBody = {
      enabled: smtp.enabled,
      host: smtp.host.trim(),
      port: Number(smtp.port) || 587,
      secure: smtp.secure,
      username: smtp.username.trim(),
      fromName: smtp.fromName.trim(),
      fromEmail: smtp.fromEmail.trim(),
      adminEmails: smtp.adminEmails,
    };
    if (smtp.password.trim()) smtpBody.password = smtp.password;

    const telegramBody = {
      enabled: telegram.enabled,
      chatId: telegram.chatId.trim(),
    };
    if (telegram.botToken.trim()) telegramBody.botToken = telegram.botToken.trim();

    savePayload(
      { smtp: smtpBody, telegram: telegramBody },
      "SMTP & Telegram notification settings saved."
    );
  };

  const handleSaveSeo = () => {
    savePayload(
      { seo, gmc },
      "SEO, Keywords, GMC & AI Search settings published live."
    );
  };

  const handleSaveSocial = () => {
    const igBody = {
      enabled: instagram.enabled,
      autoPostOnCreate: instagram.autoPostOnCreate,
      businessAccountId: instagram.businessAccountId.trim(),
      captionTemplate: instagram.captionTemplate,
    };
    if (instagram.accessToken.trim()) igBody.accessToken = instagram.accessToken.trim();

    const pinBody = {
      enabled: pinterest.enabled,
      autoPostOnCreate: pinterest.autoPostOnCreate,
      boardId: pinterest.boardId.trim(),
      baseUrl: pinterest.baseUrl.trim(),
    };
    if (pinterest.accessToken.trim()) pinBody.accessToken = pinterest.accessToken.trim();

    savePayload(
      { instagram: igBody, pinterest: pinBody },
      "Instagram & Pinterest auto-post settings saved."
    );
  };

  const runAction = async (action, extra = {}) => {
    setTesting(action);
    setError("");
    setNotice("");
    try {
      const token = localStorage.getItem("admin_token");
      const res = await fetch("/api/admin/integrations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Test failed");
      setNotice(data.message || "Action completed.");
    } catch (err) {
      setError(err.message || "Action failed");
    } finally {
      setTesting("");
    }
  };

  const clearSecret = (section, fieldKey, label) => {
    savePayload(
      { [section]: { [fieldKey]: true } },
      `Cleared saved ${label}.`
    );
  };

  const addAdminEmail = () => {
    const email = newAdminEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    if (!smtp.adminEmails.includes(email)) {
      setSmtp((prev) => ({ ...prev, adminEmails: [...prev.adminEmails, email] }));
    }
    setNewAdminEmail("");
  };

  const removeAdminEmail = (email) => {
    setSmtp((prev) => ({
      ...prev,
      adminEmails: prev.adminEmails.filter((e) => e !== email),
    }));
  };

  const addFaq = () => {
    setSeo((prev) => ({
      ...prev,
      faqs: [...prev.faqs, { q: "", a: "" }],
    }));
  };

  const updateFaq = (idx, field, val) => {
    setSeo((prev) => {
      const copy = [...prev.faqs];
      copy[idx] = { ...copy[idx], [field]: val };
      return { ...prev, faqs: copy };
    });
  };

  const removeFaq = (idx) => {
    setSeo((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((_, i) => i !== idx),
    }));
  };

  const copyText = (text, label) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => setNotice(`Copied ${label}`));
    }
  };

  const originBase =
    typeof window !== "undefined"
      ? window.location.origin
      : seo.canonicalBaseUrl || "https://www.handmadebestseller.com";

  return (
    <AdminLayout>
      <Head>
        <title>Integrations &amp; SEO — Admin</title>
      </Head>

      <div style={{ maxWidth: "1020px", margin: "0 auto", padding: "8px 0 48px" }}>
        <div style={{ marginBottom: "24px" }}>
          <h1 style={{ fontSize: "24px", fontWeight: "700", margin: "0 0 6px" }}>
            Integrations, Payments, SEO &amp; Notifications
          </h1>
          <p style={{ fontSize: "13px", color: "#a1a1aa", margin: 0 }}>
            All API keys, secrets, SMTP passwords, and tokens are encrypted server-side with AES-256-GCM and never exposed to customers.
          </p>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "20px" }}>
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setNotice("");
                  setError("");
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 16px",
                  borderRadius: "10px",
                  border: active
                    ? "1px solid rgba(168,85,247,0.7)"
                    : "1px solid rgba(255,255,255,0.08)",
                  background: active
                    ? "rgba(168,85,247,0.16)"
                    : "rgba(255,255,255,0.03)",
                  color: active ? "#f5f5f5" : "#a1a1aa",
                  fontSize: "13px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                <span>{t.icon}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {notice && (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: "10px",
              background: "rgba(34,197,94,0.12)",
              border: "1px solid rgba(34,197,94,0.35)",
              color: "#86efac",
              fontSize: "13px",
              marginBottom: "16px",
            }}
          >
            {notice}
          </div>
        )}
        {error && (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: "10px",
              background: "rgba(239,68,68,0.12)",
              border: "1px solid rgba(239,68,68,0.35)",
              color: "#fca5a5",
              fontSize: "13px",
              marginBottom: "16px",
            }}
          >
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ color: "#9ca3af", fontSize: "13px", padding: "32px 0" }}>
            Loading encrypted settings...
          </div>
        ) : (
          <>
            {/* ─────────── TAB 1: PAYMENTS ─────────── */}
            {activeTab === "payments" && (
              <div>
                <div style={cardStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", gap: "12px", flexWrap: "wrap" }}>
                    <div>
                      <h2 style={{ fontSize: "17px", fontWeight: "700", margin: 0 }}>Stripe Checkout</h2>
                      <p style={{ fontSize: "12px", color: "#9ca3af", margin: "4px 0 0" }}>
                        Cards, Apple Pay, Google Pay, and saved customer card setup sessions.
                      </p>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={stripe.enabled}
                        onChange={(e) => setStripe((p) => ({ ...p, enabled: e.target.checked }))}
                      />
                      <span>Enabled</span>
                    </label>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
                    <div>
                      <label style={labelStyle}>Mode</label>
                      <select
                        value={stripe.mode}
                        onChange={(e) => setStripe((p) => ({ ...p, mode: e.target.value }))}
                        style={inputStyle}
                      >
                        <option value="live">Live</option>
                        <option value="test">Test</option>
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Currency (ISO code)</label>
                      <input
                        type="text"
                        value={stripe.currency}
                        onChange={(e) => setStripe((p) => ({ ...p, currency: e.target.value }))}
                        placeholder="usd"
                        maxLength={3}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Publishable Key (pk_...)</label>
                      <input
                        type="text"
                        value={stripe.publishableKey}
                        onChange={(e) => setStripe((p) => ({ ...p, publishableKey: e.target.value }))}
                        placeholder="pk_live_..."
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>
                        Secret Key (sk_...){" "}
                        {settings?.stripe?.hasSecretKey && (
                          <span style={{ color: "#86efac", fontWeight: "500" }}>
                            ({settings.stripe.secretKeySource === "env" ? "env var" : settings.stripe.secretKeyMasked})
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        value={stripe.secretKey}
                        onChange={(e) => setStripe((p) => ({ ...p, secretKey: e.target.value }))}
                        placeholder={settings?.stripe?.hasSecretKey ? "Leave blank to keep saved key" : "sk_live_..."}
                        autoComplete="new-password"
                        style={inputStyle}
                      />
                      {settings?.stripe?.secretKeySource === "dashboard" && (
                        <button
                          type="button"
                          onClick={() => clearSecret("stripe", "clearSecretKey", "Stripe Secret Key")}
                          style={{ background: "none", border: "none", color: "#f87171", fontSize: "11px", padding: "4px 0 0", cursor: "pointer" }}
                        >
                          Clear saved key
                        </button>
                      )}
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                      <label style={labelStyle}>
                        Webhook Secret (whsec_... optional){" "}
                        {settings?.stripe?.hasWebhookSecret && (
                          <span style={{ color: "#86efac", fontWeight: "500" }}>
                            ({settings.stripe.webhookSecretMasked || "saved"})
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        value={stripe.webhookSecret}
                        onChange={(e) => setStripe((p) => ({ ...p, webhookSecret: e.target.value }))}
                        placeholder={settings?.stripe?.hasWebhookSecret ? "Leave blank to keep saved secret" : "whsec_..."}
                        autoComplete="new-password"
                        style={inputStyle}
                      />
                    </div>
                  </div>
                </div>

                <div style={cardStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", gap: "12px", flexWrap: "wrap" }}>
                    <div>
                      <h2 style={{ fontSize: "17px", fontWeight: "700", margin: 0 }}>PayPal Checkout (REST v2)</h2>
                      <p style={{ fontSize: "12px", color: "#9ca3af", margin: "4px 0 0" }}>
                        Get your Client ID &amp; Secret from developer.paypal.com → Apps &amp; Credentials.
                      </p>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={paypal.enabled}
                        onChange={(e) => setPaypal((p) => ({ ...p, enabled: e.target.checked }))}
                      />
                      <span>Enabled</span>
                    </label>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
                    <div>
                      <label style={labelStyle}>Mode</label>
                      <select
                        value={paypal.mode}
                        onChange={(e) => setPaypal((p) => ({ ...p, mode: e.target.value }))}
                        style={inputStyle}
                      >
                        <option value="live">Live</option>
                        <option value="sandbox">Sandbox (Testing)</option>
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Currency (ISO code)</label>
                      <input
                        type="text"
                        value={paypal.currency}
                        onChange={(e) => setPaypal((p) => ({ ...p, currency: e.target.value }))}
                        placeholder="USD"
                        maxLength={3}
                        style={inputStyle}
                      />
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                      <label style={labelStyle}>PayPal Client ID</label>
                      <input
                        type="text"
                        value={paypal.clientId}
                        onChange={(e) => setPaypal((p) => ({ ...p, clientId: e.target.value }))}
                        placeholder="AV..."
                        style={inputStyle}
                      />
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                      <label style={labelStyle}>
                        PayPal Client Secret{" "}
                        {settings?.paypal?.hasClientSecret && (
                          <span style={{ color: "#86efac", fontWeight: "500" }}>
                            ({settings.paypal.clientSecretSource === "env" ? "env var" : settings.paypal.clientSecretMasked})
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        value={paypal.clientSecret}
                        onChange={(e) => setPaypal((p) => ({ ...p, clientSecret: e.target.value }))}
                        placeholder={settings?.paypal?.hasClientSecret ? "Leave blank to keep saved secret" : "EL..."}
                        autoComplete="new-password"
                        style={inputStyle}
                      />
                      {settings?.paypal?.clientSecretSource === "dashboard" && (
                        <button
                          type="button"
                          onClick={() => clearSecret("paypal", "clearClientSecret", "PayPal Client Secret")}
                          style={{ background: "none", border: "none", color: "#f87171", fontSize: "11px", padding: "4px 0 0", cursor: "pointer" }}
                        >
                          Clear saved secret
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <button type="button" onClick={handleSavePayments} disabled={saving} style={btnPrimary}>
                  {saving ? "Saving..." : "Save Payment Settings"}
                </button>
              </div>
            )}

            {/* ─────────── TAB 2: SMTP & TELEGRAM ─────────── */}
            {activeTab === "notifications" && (
              <div>
                <div style={cardStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", gap: "12px", flexWrap: "wrap" }}>
                    <div>
                      <h2 style={{ fontSize: "17px", fontWeight: "700", margin: 0 }}>SMTP Email Notifications</h2>
                      <p style={{ fontSize: "12px", color: "#9ca3af", margin: "4px 0 0" }}>
                        Auto-emails customers on order received, payment confirmed, tracking added, status updates &amp; replies — and alerts all admin emails below.
                      </p>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={smtp.enabled}
                        onChange={(e) => setSmtp((p) => ({ ...p, enabled: e.target.checked }))}
                      />
                      <span>Enabled</span>
                    </label>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
                    <div>
                      <label style={labelStyle}>SMTP Host</label>
                      <input
                        type="text"
                        value={smtp.host}
                        onChange={(e) => setSmtp((p) => ({ ...p, host: e.target.value }))}
                        placeholder="smtp.gmail.com or mail.yourdomain.com"
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Port</label>
                      <input
                        type="number"
                        value={smtp.port}
                        onChange={(e) => setSmtp((p) => ({ ...p, port: e.target.value }))}
                        placeholder="587"
                        style={inputStyle}
                      />
                    </div>
                    <div style={{ display: "flex", alignItems: "flex-end", paddingBottom: "10px" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={smtp.secure}
                          onChange={(e) => setSmtp((p) => ({ ...p, secure: e.target.checked }))}
                        />
                        <span>Use SSL/TLS (port 465)</span>
                      </label>
                    </div>
                    <div>
                      <label style={labelStyle}>SMTP Username</label>
                      <input
                        type="text"
                        value={smtp.username}
                        onChange={(e) => setSmtp((p) => ({ ...p, username: e.target.value }))}
                        placeholder="user@yourdomain.com"
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>
                        SMTP Password{" "}
                        {settings?.smtp?.hasPassword && (
                          <span style={{ color: "#86efac", fontWeight: "500" }}>
                            ({settings.smtp.passwordMasked || "saved"})
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        value={smtp.password}
                        onChange={(e) => setSmtp((p) => ({ ...p, password: e.target.value }))}
                        placeholder={settings?.smtp?.hasPassword ? "Leave blank to keep saved password" : "App password"}
                        autoComplete="new-password"
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>From Name</label>
                      <input
                        type="text"
                        value={smtp.fromName}
                        onChange={(e) => setSmtp((p) => ({ ...p, fromName: e.target.value }))}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>From Email</label>
                      <input
                        type="email"
                        value={smtp.fromEmail}
                        onChange={(e) => setSmtp((p) => ({ ...p, fromEmail: e.target.value }))}
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  {/* Multi-Email Admin Alerts List */}
                  <div style={{ marginTop: "20px", paddingTop: "18px", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                    <label style={labelStyle}>Admin Notification Emails (add as many as you want)</label>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <input
                        type="email"
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addAdminEmail())}
                        placeholder="team@handmadebestseller.com"
                        style={{ ...inputStyle, flex: 1, minWidth: "220px" }}
                      />
                      <button type="button" onClick={addAdminEmail} style={btnSecondary}>
                        + Add Email
                      </button>
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "10px" }}>
                      {smtp.adminEmails.length === 0 ? (
                        <span style={{ fontSize: "12px", color: "#9ca3af" }}>No admin emails added yet.</span>
                      ) : (
                        smtp.adminEmails.map((em) => (
                          <span
                            key={em}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "8px",
                              padding: "6px 12px",
                              borderRadius: "999px",
                              background: "rgba(168,85,247,0.16)",
                              border: "1px solid rgba(168,85,247,0.35)",
                              fontSize: "12px",
                              color: "#e9d5ff",
                            }}
                          >
                            {em}
                            <button
                              type="button"
                              onClick={() => removeAdminEmail(em)}
                              style={{ background: "none", border: "none", color: "#fca5a5", cursor: "pointer", padding: 0, fontWeight: "700" }}
                              aria-label={`Remove ${em}`}
                            >
                              ×
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Test Email */}
                  <div style={{ marginTop: "18px", display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                    <input
                      type="email"
                      value={testEmailTarget}
                      onChange={(e) => setTestEmailTarget(e.target.value)}
                      placeholder="Optional test recipient (defaults to first admin email)"
                      style={{ ...inputStyle, flex: 1, minWidth: "240px" }}
                    />
                    <button
                      type="button"
                      onClick={() => runAction("test_smtp", { toEmail: testEmailTarget.trim() })}
                      disabled={testing === "test_smtp"}
                      style={btnSecondary}
                    >
                      {testing === "test_smtp" ? "Sending..." : "Send Test Email"}
                    </button>
                  </div>
                </div>

                <div style={cardStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", gap: "12px", flexWrap: "wrap" }}>
                    <div>
                      <h2 style={{ fontSize: "17px", fontWeight: "700", margin: 0 }}>Telegram Bot Alerts</h2>
                      <p style={{ fontSize: "12px", color: "#9ca3af", margin: "4px 0 0" }}>
                        Create a bot with @BotFather, get your Chat ID with @userinfobot, then click Send Test Telegram.
                      </p>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={telegram.enabled}
                        onChange={(e) => setTelegram((p) => ({ ...p, enabled: e.target.checked }))}
                      />
                      <span>Enabled</span>
                    </label>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px" }}>
                    <div>
                      <label style={labelStyle}>
                        Bot Token{" "}
                        {settings?.telegram?.hasBotToken && (
                          <span style={{ color: "#86efac", fontWeight: "500" }}>
                            ({settings.telegram.botTokenSource === "env" ? "env var" : settings.telegram.botTokenMasked})
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        value={telegram.botToken}
                        onChange={(e) => setTelegram((p) => ({ ...p, botToken: e.target.value }))}
                        placeholder={settings?.telegram?.hasBotToken ? "Leave blank to keep saved token" : "123456:ABC..."}
                        autoComplete="new-password"
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Chat ID / User ID</label>
                      <input
                        type="text"
                        value={telegram.chatId}
                        onChange={(e) => setTelegram((p) => ({ ...p, chatId: e.target.value }))}
                        placeholder="e.g. 123456789 or -100..."
                        style={inputStyle}
                      />
                    </div>
                  </div>
                  <div style={{ marginTop: "14px" }}>
                    <button
                      type="button"
                      onClick={() => runAction("test_telegram")}
                      disabled={testing === "test_telegram"}
                      style={btnSecondary}
                    >
                      {testing === "test_telegram" ? "Sending..." : "Send Test Telegram"}
                    </button>
                  </div>
                </div>

                <button type="button" onClick={handleSaveNotifications} disabled={saving} style={btnPrimary}>
                  {saving ? "Saving..." : "Save Notification Settings"}
                </button>
              </div>
            )}

            {/* ─────────── TAB 3: SEO, GMC & AI SEARCH ─────────── */}
            {activeTab === "seo" && (
              <div>
                <div style={cardStyle}>
                  <h2 style={{ fontSize: "17px", fontWeight: "700", margin: "0 0 6px" }}>
                    Live Discovery URLs (Google &amp; AI Search)
                  </h2>
                  <p style={{ fontSize: "12px", color: "#9ca3af", margin: "0 0 14px" }}>
                    Submit these URLs in Google Search Console &amp; Google Merchant Center. They update automatically whenever you save changes or add products.
                  </p>
                  <div style={{ display: "grid", gap: "8px" }}>
                    {[
                      { label: "Google Merchant Center Feed (XML)", path: "/api/feeds/gmc.xml" },
                      { label: "XML Sitemap", path: "/api/sitemap.xml" },
                      { label: "AI Search Context (llms.txt)", path: "/api/llms.txt" },
                      { label: "Robots.txt (GPTBot, Gemini, Claude, Perplexity)", path: "/api/robots.txt" },
                    ].map((item) => {
                      const fullUrl = `${originBase}${item.path}`;
                      return (
                        <div
                          key={item.path}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "10px",
                            flexWrap: "wrap",
                            background: "rgba(0,0,0,0.35)",
                            border: "1px solid rgba(255,255,255,0.08)",
                            borderRadius: "10px",
                            padding: "10px 12px",
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: "12px", fontWeight: "600", color: "#e4e4e7" }}>{item.label}</div>
                            <div style={{ fontSize: "11px", color: "#a78bfa", wordBreak: "break-all" }}>{fullUrl}</div>
                          </div>
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button type="button" onClick={() => copyText(fullUrl, item.label)} style={btnSecondary}>
                              Copy
                            </button>
                            <a
                              href={item.path}
                              target="_blank"
                              rel="noreferrer"
                              style={{ ...btnSecondary, textDecoration: "none", display: "inline-flex", alignItems: "center" }}
                            >
                              Open ↗
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div style={cardStyle}>
                  <h2 style={{ fontSize: "17px", fontWeight: "700", margin: "0 0 14px" }}>
                    Meta Tags, Headings (H1 / H2 / H3) &amp; Keywords
                  </h2>
                  <div style={{ display: "grid", gap: "14px" }}>
                    <div>
                      <label style={labelStyle}>Site Title (&lt;title&gt;)</label>
                      <input
                        type="text"
                        value={seo.siteTitle}
                        onChange={(e) => setSeo((p) => ({ ...p, siteTitle: e.target.value }))}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Meta Description (recommended 140–160 chars)</label>
                      <textarea
                        rows={2}
                        value={seo.metaDescription}
                        onChange={(e) => setSeo((p) => ({ ...p, metaDescription: e.target.value }))}
                        style={inputStyle}
                      />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px" }}>
                      <div>
                        <label style={labelStyle}>Short-Tail Keywords (comma-separated)</label>
                        <textarea
                          rows={2}
                          value={seo.shortTailKeywords}
                          onChange={(e) => setSeo((p) => ({ ...p, shortTailKeywords: e.target.value }))}
                          placeholder="moroccan sandals, leather bags, raffia baskets"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>Long-Tail Keywords (comma-separated)</label>
                        <textarea
                          rows={2}
                          value={seo.longTailKeywords}
                          onChange={(e) => setSeo((p) => ({ ...p, longTailKeywords: e.target.value }))}
                          placeholder="handmade moroccan leather sandals wholesale, artisan palm tote bag usa"
                          style={inputStyle}
                        />
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>H1 Heading (Primary SEO Headline)</label>
                      <input
                        type="text"
                        value={seo.h1}
                        onChange={(e) => setSeo((p) => ({ ...p, h1: e.target.value }))}
                        style={inputStyle}
                      />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px" }}>
                      <div>
                        <label style={labelStyle}>H2 Heading</label>
                        <input
                          type="text"
                          value={seo.h2}
                          onChange={(e) => setSeo((p) => ({ ...p, h2: e.target.value }))}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>H3 Heading</label>
                        <input
                          type="text"
                          value={seo.h3}
                          onChange={(e) => setSeo((p) => ({ ...p, h3: e.target.value }))}
                          style={inputStyle}
                        />
                      </div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px" }}>
                      <div>
                        <label style={labelStyle}>Canonical Base URL</label>
                        <input
                          type="text"
                          value={seo.canonicalBaseUrl}
                          onChange={(e) => setSeo((p) => ({ ...p, canonicalBaseUrl: e.target.value }))}
                          placeholder="https://www.handmadebestseller.com"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>Social Share / OG Image URL</label>
                        <input
                          type="text"
                          value={seo.ogImage}
                          onChange={(e) => setSeo((p) => ({ ...p, ogImage: e.target.value }))}
                          placeholder="/logo.jpg"
                          style={inputStyle}
                        />
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>AI Search Summary (used by ChatGPT, Gemini, Perplexity &amp; /api/llms.txt)</label>
                      <textarea
                        rows={4}
                        value={seo.aiSummary}
                        onChange={(e) => setSeo((p) => ({ ...p, aiSummary: e.target.value }))}
                        style={inputStyle}
                      />
                    </div>
                  </div>
                </div>

                {/* FAQ JSON-LD */}
                <div style={cardStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", gap: "12px", flexWrap: "wrap" }}>
                    <div>
                      <h2 style={{ fontSize: "17px", fontWeight: "700", margin: 0 }}>FAQ Structured Data (JSON-LD)</h2>
                      <p style={{ fontSize: "12px", color: "#9ca3af", margin: "4px 0 0" }}>
                        Helps your store appear in Google rich answers and AI chat recommendations.
                      </p>
                    </div>
                    <button type="button" onClick={addFaq} style={btnSecondary}>+ Add FAQ</button>
                  </div>
                  <div style={{ display: "grid", gap: "12px" }}>
                    {seo.faqs.map((faq, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: "12px",
                          borderRadius: "10px",
                          background: "rgba(0,0,0,0.3)",
                          border: "1px solid rgba(255,255,255,0.08)",
                          display: "grid",
                          gap: "8px",
                        }}
                      >
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <input
                            type="text"
                            value={faq.q}
                            onChange={(e) => updateFaq(idx, "q", e.target.value)}
                            placeholder="Question"
                            style={inputStyle}
                          />
                          <button
                            type="button"
                            onClick={() => removeFaq(idx)}
                            style={{ ...btnSecondary, color: "#fca5a5", flexShrink: 0 }}
                          >
                            Remove
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={faq.a}
                          onChange={(e) => updateFaq(idx, "a", e.target.value)}
                          placeholder="Clear, factual answer"
                          style={inputStyle}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* GMC */}
                <div style={cardStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "12px" }}>
                    <h2 style={{ fontSize: "17px", fontWeight: "700", margin: 0 }}>Google Merchant Center (GMC)</h2>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={gmc.enabled}
                        onChange={(e) => setGmc((p) => ({ ...p, enabled: e.target.checked }))}
                      />
                      <span>Feed Enabled</span>
                    </label>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px" }}>
                    <div>
                      <label style={labelStyle}>Default Brand</label>
                      <input
                        type="text"
                        value={gmc.defaultBrand}
                        onChange={(e) => setGmc((p) => ({ ...p, defaultBrand: e.target.value }))}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Condition</label>
                      <select
                        value={gmc.defaultCondition}
                        onChange={(e) => setGmc((p) => ({ ...p, defaultCondition: e.target.value }))}
                        style={inputStyle}
                      >
                        <option value="new">New</option>
                        <option value="refurbished">Refurbished</option>
                        <option value="used">Used</option>
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Currency</label>
                      <input
                        type="text"
                        value={gmc.currency}
                        onChange={(e) => setGmc((p) => ({ ...p, currency: e.target.value }))}
                        maxLength={3}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Target Country</label>
                      <input
                        type="text"
                        value={gmc.country}
                        onChange={(e) => setGmc((p) => ({ ...p, country: e.target.value }))}
                        maxLength={2}
                        style={inputStyle}
                      />
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                      <label style={labelStyle}>Default Google Product Category</label>
                      <input
                        type="text"
                        value={gmc.defaultGoogleCategory}
                        onChange={(e) => setGmc((p) => ({ ...p, defaultGoogleCategory: e.target.value }))}
                        style={inputStyle}
                      />
                    </div>
                  </div>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12.5px", color: "#d4d4d8", marginTop: "12px", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={gmc.includeAllByDefault}
                      onChange={(e) => setGmc((p) => ({ ...p, includeAllByDefault: e.target.checked }))}
                    />
                    <span>New products are <strong>off</strong> by default — only products switched to <strong>GMC On</strong> in Products Manager appear in <code>/api/feeds/gmc.xml</code></span>
                  </label>
                </div>

                {/* Guide */}
                <div style={{ ...cardStyle, background: "rgba(99,102,241,0.08)", borderColor: "rgba(129,140,248,0.28)" }}>
                  <h2 style={{ fontSize: "16px", fontWeight: "700", margin: "0 0 10px", color: "#c7d2fe" }}>
                    Quick Guide: How to Rank on Google &amp; AI Search (ChatGPT / Gemini)
                  </h2>
                  <ol style={{ margin: 0, paddingLeft: "18px", fontSize: "12.5px", color: "#d4d4d8", lineHeight: "1.75" }}>
                    <li><strong>Add real buyer keywords:</strong> Put broad phrases in Short-Tail and specific buying intent phrases (material, origin, wholesale) in Long-Tail.</li>
                    <li><strong>Set clear H1 / H2 / H3 &amp; Meta Description:</strong> Include your main product keyword naturally in H1 and Site Title.</li>
                    <li><strong>Feed Google Merchant Center:</strong> Copy <code>/api/feeds/gmc.xml</code> into GMC → Products → Feeds → Scheduled fetch (daily). Toggle individual items inside Products Manager.</li>
                    <li><strong>Submit Sitemap in Search Console:</strong> Add <code>/api/sitemap.xml</code> under Google Search Console → Sitemaps.</li>
                    <li><strong>Keep AI Summary &amp; FAQs factual:</strong> ChatGPT, Perplexity, and Gemini read <code>/api/llms.txt</code> and your FAQ JSON-LD directly to recommend stores.</li>
                    <li><strong>Add alt-friendly titles &amp; clear descriptions:</strong> Every product you post automatically appears in both your sitemap and GMC feed.</li>
                  </ol>
                </div>

                <button type="button" onClick={handleSaveSeo} disabled={saving} style={btnPrimary}>
                  {saving ? "Saving..." : "Save & Publish SEO / GMC Settings"}
                </button>
              </div>
            )}

            {/* ─────────── TAB 4: INSTAGRAM & PINTEREST ─────────── */}
            {activeTab === "social" && (
              <div>
                <div style={cardStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "12px" }}>
                    <div>
                      <h2 style={{ fontSize: "17px", fontWeight: "700", margin: 0 }}>Instagram Business Auto-Post</h2>
                      <p style={{ fontSize: "12px", color: "#9ca3af", margin: "4px 0 0" }}>
                        Uses Instagram Graph API v20.0. Requires an Instagram Business Account linked to a Facebook Page &amp; a public HTTPS product image.
                      </p>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={instagram.enabled}
                        onChange={(e) => setInstagram((p) => ({ ...p, enabled: e.target.checked }))}
                      />
                      <span>Enabled</span>
                    </label>
                  </div>
                  <div style={{ display: "grid", gap: "14px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px" }}>
                      <div>
                        <label style={labelStyle}>Instagram Business Account ID</label>
                        <input
                          type="text"
                          value={instagram.businessAccountId}
                          onChange={(e) => setInstagram((p) => ({ ...p, businessAccountId: e.target.value }))}
                          placeholder="178414..."
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>
                          Long-Lived Access Token{" "}
                          {settings?.instagram?.hasAccessToken && (
                            <span style={{ color: "#86efac", fontWeight: "500" }}>
                              ({settings.instagram.accessTokenMasked || "saved"})
                            </span>
                          )}
                        </label>
                        <input
                          type="password"
                          value={instagram.accessToken}
                          onChange={(e) => setInstagram((p) => ({ ...p, accessToken: e.target.value }))}
                          placeholder={settings?.instagram?.hasAccessToken ? "Leave blank to keep saved token" : "EAA..."}
                          autoComplete="new-password"
                          style={inputStyle}
                        />
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>Caption Template</label>
                      <textarea
                        rows={3}
                        value={instagram.captionTemplate}
                        onChange={(e) => setInstagram((p) => ({ ...p, captionTemplate: e.target.value }))}
                        style={inputStyle}
                      />
                      <div style={hintStyle}>Placeholders: {"{{title}}"}, {"{{price}}"}, {"{{url}}"}, {"{{brand}}"}</div>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={instagram.autoPostOnCreate}
                        onChange={(e) => setInstagram((p) => ({ ...p, autoPostOnCreate: e.target.checked }))}
                      />
                      <span>Automatically post new active products to Instagram</span>
                    </label>
                  </div>
                </div>

                <div style={cardStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "12px" }}>
                    <div>
                      <h2 style={{ fontSize: "17px", fontWeight: "700", margin: 0 }}>Pinterest v5 Auto-Pin</h2>
                      <p style={{ fontSize: "12px", color: "#9ca3af", margin: "4px 0 0" }}>
                        Pins new products straight to your selected Pinterest Board with direct product links.
                      </p>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={pinterest.enabled}
                        onChange={(e) => setPinterest((p) => ({ ...p, enabled: e.target.checked }))}
                      />
                      <span>Enabled</span>
                    </label>
                  </div>
                  <div style={{ display: "grid", gap: "14px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
                      <div>
                        <label style={labelStyle}>Board ID</label>
                        <input
                          type="text"
                          value={pinterest.boardId}
                          onChange={(e) => setPinterest((p) => ({ ...p, boardId: e.target.value }))}
                          placeholder="Pinterest board ID"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>
                          Access Token{" "}
                          {settings?.pinterest?.hasAccessToken && (
                            <span style={{ color: "#86efac", fontWeight: "500" }}>
                              ({settings.pinterest.accessTokenMasked || "saved"})
                            </span>
                          )}
                        </label>
                        <input
                          type="password"
                          value={pinterest.accessToken}
                          onChange={(e) => setPinterest((p) => ({ ...p, accessToken: e.target.value }))}
                          placeholder={settings?.pinterest?.hasAccessToken ? "Leave blank to keep saved token" : "pina_..."}
                          autoComplete="new-password"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>Store Base URL</label>
                        <input
                          type="text"
                          value={pinterest.baseUrl}
                          onChange={(e) => setPinterest((p) => ({ ...p, baseUrl: e.target.value }))}
                          placeholder="https://www.handmadebestseller.com"
                          style={inputStyle}
                        />
                      </div>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={pinterest.autoPostOnCreate}
                        onChange={(e) => setPinterest((p) => ({ ...p, autoPostOnCreate: e.target.checked }))}
                      />
                      <span>Automatically pin new active products to Pinterest</span>
                    </label>
                  </div>
                </div>

                <button type="button" onClick={handleSaveSocial} disabled={saving} style={btnPrimary}>
                  {saving ? "Saving..." : "Save Social Auto-Post Settings"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}
