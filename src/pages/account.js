// src/pages/account.js
import Head from "next/head";
import Link from "next/link";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter } from "next/router";
import { useCustomer } from "@/context/CustomerContext";
import { formatMoney, getWholesalePrice } from "@/lib/wholesale";
import { extractVariationsFromProduct, getProductVariations } from "@/lib/productVariations";
import ContactModal from "@/components/ContactModal";

const MIN_ISSUE_CHARS = 600;

function formatOrderedVariation(item) {
  if (!item) return "";
  const parts = [];
  if (item.selectedSize) parts.push(`Size: ${item.selectedSize}`);
  if (item.selectedColor) parts.push(`Color: ${item.selectedColor}`);
  if (item.note) parts.push(`Note: ${item.note}`);
  return parts.join(" · ");
}

function buildVariationOptions(orderItem, catalogProducts = []) {
  const options = [];
  const seen = new Set();
  const pushOpt = (val) => {
    const clean = String(val || "").trim();
    if (!clean || seen.has(clean.toLowerCase())) return;
    seen.add(clean.toLowerCase());
    options.push(clean);
  };

  const orderedVar = formatOrderedVariation(orderItem);
  if (orderedVar) pushOpt(orderedVar);

  if (orderItem) {
    const skuLower = String(orderItem.sku || "").trim().toLowerCase();
    const titleLower = String(orderItem.title || "").trim().toLowerCase();
    const match = catalogProducts.find(
      (p) =>
        (skuLower && String(p.sku || "").trim().toLowerCase() === skuLower) ||
        (titleLower && String(p.title || "").trim().toLowerCase() === titleLower)
    );

    if (match) {
      const explicitVars = getProductVariations(match);
      const inferredVars = extractVariationsFromProduct(match);
      const sizes = explicitVars.sizes.length > 0 ? explicitVars.sizes : inferredVars.sizes;
      const colors = explicitVars.colors.length > 0 ? explicitVars.colors : inferredVars.colors;

      if (sizes.length > 0 && colors.length > 0) {
        sizes.forEach((s) => {
          colors.forEach((c) => {
            pushOpt(`Size: ${s.label || s.abbr} · Color: ${c.name}`);
          });
        });
      }
      sizes.forEach((s) => pushOpt(`Size: ${s.label || s.abbr}`));
      colors.forEach((c) => pushOpt(`Color: ${c.name}`));
      if (match.primary_color) pushOpt(`Color: ${match.primary_color}`);
    }
  }

  if (options.length === 0) {
    pushOpt("Standard / As Ordered");
  } else {
    pushOpt("Standard / As Ordered");
  }

  return options;
}

function resolveItemSku(orderItem, catalogProducts = []) {
  if (!orderItem) return "";
  if (orderItem.sku) return String(orderItem.sku).trim();
  const titleLower = String(orderItem.title || "").trim().toLowerCase();
  const match = catalogProducts.find(
    (p) => titleLower && String(p.title || "").trim().toLowerCase() === titleLower
  );
  return String(match?.sku || orderItem.key || "N/A").trim();
}

export default function AccountPage() {
  const router = useRouter();
  const {
    customer,
    token,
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

  const [tab, setTab] = useState("saved"); // saved | watchlist | orders | chat | issue
  const [checkoutNotice, setCheckoutNotice] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const confirmedSessionRef = useRef(null);

  // Contact modal
  const [contactOpen, setContactOpen] = useState(false);

  // Support Chat & Issue Reports state
  const [agents, setAgents] = useState([]);
  const [supportMessages, setSupportMessages] = useState([]);
  const [supportLoading, setSupportLoading] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState("sarah");
  const [chatSubject, setChatSubject] = useState("");
  const [chatMessage, setChatMessage] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatSuccess, setChatSuccess] = useState("");
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyingThreadId, setReplyingThreadId] = useState(null);

  // Catalog products (used to enrich SKU / variation choices in Issue Wizard)
  const [catalogProducts, setCatalogProducts] = useState([]);

  // Multi-step Report an Issue Wizard state
  const [issueStep, setIssueStep] = useState(1); // 1 | 2 | 3
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [reportedItems, setReportedItems] = useState([]);
  const [issueExplanation, setIssueExplanation] = useState("");
  const [issueSubmitting, setIssueSubmitting] = useState(false);
  const [issueError, setIssueError] = useState("");
  const [issueSuccess, setIssueSuccess] = useState("");

  // Saved Payment Methods state (PCI-compliant: Stripe Setup tokens + PayPal email only)
  const [savedMethods, setSavedMethods] = useState([]);
  const [defaultGateway, setDefaultGateway] = useState("stripe");
  const [stripeSetupAvailable, setStripeSetupAvailable] = useState(false);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentsBusy, setPaymentsBusy] = useState(false);
  const [paymentsError, setPaymentsError] = useState("");
  const [paymentsNotice, setPaymentsNotice] = useState("");
  const [paypalEmailInput, setPaypalEmailInput] = useState("");
  const confirmedSetupRef = useRef(null);

  const fetchSupportData = useCallback(async () => {
    const authToken = token || (typeof window !== "undefined" ? localStorage.getItem("hbs_customer_token") : null);
    if (!authToken) return;
    setSupportLoading(true);
    try {
      const res = await fetch("/api/customer/support", {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok) {
        const nextAgents = Array.isArray(data.agents) ? data.agents : [];
        setAgents(nextAgents);
        if (nextAgents.length > 0) {
          setSelectedAgentId((prev) =>
            nextAgents.some((a) => a.id === prev) ? prev : nextAgents[0].id
          );
        }
        setSupportMessages(Array.isArray(data.messages) ? data.messages : []);
      }
    } catch (err) {
      console.error("Failed to fetch customer support:", err);
    } finally {
      setSupportLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!customer) return;
    const t = setTimeout(() => {
      fetchSupportData();
    }, 0);
    fetch("/api/products")
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (Array.isArray(list)) setCatalogProducts(list);
      })
      .catch(() => {});
    return () => clearTimeout(t);
  }, [customer, fetchSupportData]);

    const fetchPaymentMethods = useCallback(async () => {
    const authToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("hbs_customer_token") : null);
    if (!authToken) return;
    setPaymentsLoading(true);
    try {
      const res = await fetch("/api/customer/payment-methods", {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok) {
        setSavedMethods(Array.isArray(data.methods) ? data.methods : []);
        setDefaultGateway(data.defaultPaymentGateway || "stripe");
        setStripeSetupAvailable(Boolean(data.stripeSetupAvailable));
      }
    } catch {}
    finally {
      setPaymentsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!customer) return;
    const t = setTimeout(() => {
      fetchPaymentMethods();
    }, 0);
    return () => clearTimeout(t);
  }, [customer, fetchPaymentMethods]);

  useEffect(() => {
    if (!router.isReady) return;
    const queryTab = String(router.query.tab || "");
    const queryCheckout = String(router.query.checkout || "");
    const querySetup = String(router.query.setup || "");
    const timer = setTimeout(() => {
      if (["saved", "watchlist", "orders", "chat", "issue", "payments"].includes(queryTab)) {
        setTab(queryTab);
      }
      if (queryCheckout === "canceled") {
        setCheckoutError("Stripe checkout was canceled. Your cart items are still saved.");
      }
      if (querySetup === "canceled") {
        setPaymentsError("Card linking was canceled.");
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [router.isReady, router.query.tab, router.query.checkout, router.query.setup]);

  useEffect(() => {
    if (!router.isReady || !customer) return;
    const { setup, session_id } = router.query;
    if (setup === "success" && session_id && confirmedSetupRef.current !== session_id) {
      confirmedSetupRef.current = String(session_id);
      const authToken =
        token || (typeof window !== "undefined" ? localStorage.getItem("hbs_customer_token") : null);
      if (!authToken) return;
      (async () => {
        setPaymentsBusy(true);
        setPaymentsError("");
        try {
          const res = await fetch("/api/customer/payment-methods", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({ action: "confirm_stripe_setup", sessionId: String(session_id) }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Could not verify linked card.");
          setSavedMethods(Array.isArray(data.methods) ? data.methods : []);
          setDefaultGateway("stripe");
          setTab("payments");
          setPaymentsNotice("Card securely linked with Stripe!");
          router.replace("/account?tab=payments", undefined, { shallow: true });
        } catch (err) {
          setPaymentsError(err.message || "Failed to link card.");
        } finally {
          setPaymentsBusy(false);
        }
      })();
    }
  }, [router, router.isReady, router.query, customer, token]);

  const handleStartStripeSetup = async () => {
    const authToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("hbs_customer_token") : null);
    if (!authToken) return;
    setPaymentsBusy(true);
    setPaymentsError("");
    setPaymentsNotice("");
    try {
      const res = await fetch("/api/customer/payment-methods", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action: "start_stripe_setup" }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Could not start card setup.");
      window.location.href = data.url;
    } catch (err) {
      setPaymentsError(err.message || "Could not start card setup.");
      setPaymentsBusy(false);
    }
  };

  const handleAddPaypal = async (e) => {
    e.preventDefault();
    const authToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("hbs_customer_token") : null);
    if (!authToken) return;
    setPaymentsBusy(true);
    setPaymentsError("");
    setPaymentsNotice("");
    try {
      const res = await fetch("/api/customer/payment-methods", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          action: "add_paypal",
          paypalEmail: paypalEmailInput.trim(),
          setDefault: defaultGateway === "paypal",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save PayPal email.");
      setSavedMethods(Array.isArray(data.methods) ? data.methods : []);
      setPaypalEmailInput("");
      setPaymentsNotice("PayPal email preference saved.");
    } catch (err) {
      setPaymentsError(err.message || "Could not save PayPal email.");
    } finally {
      setPaymentsBusy(false);
    }
  };

  const handleRemovePaymentMethod = async (id) => {
    const authToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("hbs_customer_token") : null);
    if (!authToken) return;
    setPaymentsBusy(true);
    setPaymentsError("");
    try {
      const res = await fetch(`/api/customer/payment-methods?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not remove payment method.");
      setSavedMethods(Array.isArray(data.methods) ? data.methods : []);
      setPaymentsNotice("Payment method removed.");
    } catch (err) {
      setPaymentsError(err.message || "Remove failed.");
    } finally {
      setPaymentsBusy(false);
    }
  };

  const handleSetDefaultGateway = async (gw) => {
    const authToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("hbs_customer_token") : null);
    if (!authToken) return;
    setPaymentsBusy(true);
    setPaymentsError("");
    try {
      const res = await fetch("/api/customer/payment-methods", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action: "set_default_gateway", gateway: gw }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update default gateway.");
      setDefaultGateway(data.defaultPaymentGateway || gw);
      setPaymentsNotice(`Default payment method set to ${gw === "paypal" ? "PayPal" : "Stripe"}.`);
    } catch (err) {
      setPaymentsError(err.message || "Update failed.");
    } finally {
      setPaymentsBusy(false);
    }
  };

  useEffect(() => {
    if (!router.isReady || !customer) return;
    const { checkout, session_id } = router.query;
    if (checkout === "success" && session_id && confirmedSessionRef.current !== session_id) {
      confirmedSessionRef.current = String(session_id);
      const run = async () => {
        setConfirmingPayment(true);
        setCheckoutError("");
        try {
          const order = await confirmStripeOrder(String(session_id));
          setTab("orders");
          setCheckoutNotice(
            `Payment confirmed via Stripe! Wholesale order ${order?.orderNumber || ""} has been placed.`
          );
          router.replace("/account?tab=orders", undefined, { shallow: true });
        } catch (err) {
          setCheckoutError(err.message || "Could not verify Stripe payment.");
        } finally {
          setConfirmingPayment(false);
        }
      };
      run();
    }
  }, [router, router.isReady, router.query, customer, confirmStripeOrder]);

  // Derived selections for Issue Wizard
  const effectiveOrderId = useMemo(() => {
    if (selectedOrderId && orders.some((o) => o.id === selectedOrderId)) {
      return selectedOrderId;
    }
    return orders[0]?.id || "";
  }, [selectedOrderId, orders]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === effectiveOrderId) || null,
    [orders, effectiveOrderId]
  );

  const isSelectedOrderDelivered =
    Boolean(selectedOrder) &&
    String(selectedOrder.status || "").trim().toLowerCase() === "delivered";

  const makeItemRow = useCallback(
    (orderObj, itemIdx = 0) => {
      const items = Array.isArray(orderObj?.items) ? orderObj.items : [];
      const safeIdx = items[itemIdx] ? itemIdx : 0;
      const item = items[safeIdx];
      if (!item) {
        return { itemIndex: 0, title: "", sku: "", variation: "Standard / As Ordered", qty: 1, price: "" };
      }
      const variations = buildVariationOptions(item, catalogProducts);
      return {
        itemIndex: safeIdx,
        title: item.title || "Product",
        sku: resolveItemSku(item, catalogProducts),
        variation: variations[0] || "Standard / As Ordered",
        qty: item.qty || 1,
        price: item.wholesaleUnitPrice ?? item.retailPrice ?? "",
      };
    },
    [catalogProducts]
  );

  const handleSelectOrderForIssue = (nextOrderId) => {
    setSelectedOrderId(nextOrderId);
    setIssueStep(1);
    setReportedItems([]);
    setIssueError("");
    setIssueSuccess("");
  };

  const handleProceedToStep2 = () => {
    if (!selectedOrder || !isSelectedOrderDelivered) return;
    setIssueError("");
    if (reportedItems.length === 0) {
      setReportedItems([makeItemRow(selectedOrder, 0)]);
    }
    setIssueStep(2);
  };

  const handleChangeReportedItem = (rowIdx, nextItemIdxStr) => {
    const nextItemIdx = parseInt(nextItemIdxStr, 10) || 0;
    const freshRow = makeItemRow(selectedOrder, nextItemIdx);
    setReportedItems((prev) => prev.map((r, idx) => (idx === rowIdx ? freshRow : r)));
  };

  const handleChangeReportedVariation = (rowIdx, nextVariation) => {
    setReportedItems((prev) =>
      prev.map((r, idx) => (idx === rowIdx ? { ...r, variation: nextVariation } : r))
    );
  };

  const handleAddAnotherItem = () => {
    if (!selectedOrder) return;
    const orderItems = Array.isArray(selectedOrder.items) ? selectedOrder.items : [];
    const usedIndices = new Set(reportedItems.map((r) => r.itemIndex));
    const nextUnused = orderItems.findIndex((_, idx) => !usedIndices.has(idx));
    const targetIdx = nextUnused !== -1 ? nextUnused : 0;
    setReportedItems((prev) => [...prev, makeItemRow(selectedOrder, targetIdx)]);
  };

  const handleRemoveReportedItem = (rowIdx) => {
    setReportedItems((prev) => prev.filter((_, idx) => idx !== rowIdx));
  };

  const handleSubmitIssueReport = async (e) => {
    e.preventDefault();
    setIssueError("");
    setIssueSuccess("");
    if (!selectedOrder) return setIssueError("Please select an order.");
    if (!isSelectedOrderDelivered) return setIssueError("Your order it's on way");
    if (reportedItems.length === 0) return setIssueError("Please select at least one item.");
    if (issueExplanation.trim().length < MIN_ISSUE_CHARS) {
      return setIssueError(
        `Please write at least ${MIN_ISSUE_CHARS} characters explaining the return or issue.`
      );
    }

    const authToken = token || localStorage.getItem("hbs_customer_token");
    setIssueSubmitting(true);
    try {
      const res = await fetch("/api/customer/support", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          type: "issue_report",
          orderId: selectedOrder.id,
          orderNumber: selectedOrder.orderNumber,
          reportedItems,
          explanation: issueExplanation.trim(),
          agentId: selectedAgentId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit issue report.");
      setIssueSuccess(
        `Your issue report for Order ${selectedOrder.orderNumber} has been sent to our admin support team.`
      );
      setIssueExplanation("");
      setReportedItems([]);
      setIssueStep(1);
      await fetchSupportData();
    } catch (err) {
      setIssueError(err.message || "Failed to submit issue report.");
    } finally {
      setIssueSubmitting(false);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    setChatError("");
    setChatSuccess("");
    const clean = chatMessage.trim();
    if (!clean) return setChatError("Please write a message.");
    const authToken = token || localStorage.getItem("hbs_customer_token");
    setChatSending(true);
    try {
      const res = await fetch("/api/customer/support", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          type: "support_chat",
          agentId: selectedAgentId,
          subject: chatSubject.trim() || "Wholesale Support Chat",
          message: clean,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send message.");
      setChatSubject("");
      setChatMessage("");
      setChatSuccess("Message sent! Our agent will reply shortly.");
      await fetchSupportData();
    } catch (err) {
      setChatError(err.message || "Failed to send message.");
    } finally {
      setChatSending(false);
    }
  };

  const handleReplyThread = async (threadMsg) => {
    const text = (replyDrafts[threadMsg.id] || "").trim();
    if (!text) return;
    const authToken = token || localStorage.getItem("hbs_customer_token");
    setReplyingThreadId(threadMsg.id);
    setChatError("");
    try {
      const res = await fetch("/api/customer/support", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          type: "support_chat",
          agentId: threadMsg.agentId || selectedAgentId,
          threadId: threadMsg.id,
          message: text,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send reply.");
      setReplyDrafts((prev) => ({ ...prev, [threadMsg.id]: "" }));
      await fetchSupportData();
    } catch (err) {
      setChatError(err.message || "Failed to send reply.");
    } finally {
      setReplyingThreadId(null);
    }
  };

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
  const issueTickets = supportMessages.filter((m) => m.type === "issue_report");
  const chatTickets = supportMessages.filter((m) => m.type !== "issue_report");
  const explanationLength = issueExplanation.trim().length;
  const explanationPct = Math.min(100, Math.round((explanationLength / MIN_ISSUE_CHARS) * 100));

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

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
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

        {/* Welcome & Support Quick-Actions Banner */}
        <div style={{ background: "#fff", borderRadius: "18px", border: "1px solid rgba(0,0,0,0.07)", padding: "24px", marginBottom: "18px", display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
            <div>
              <h1 style={{ margin: "0 0 4px", fontSize: "22px", fontWeight: "700" }}>
                Welcome, {customer.name}
              </h1>
              <div style={{ fontSize: "13px", color: "#666" }}>
                {customer.businessName ? `${customer.businessName} · ` : ""}
                {customer.email}
                {customer.phone ? ` · ${customer.phone}` : ""}
              </div>
              {customer.shippingAddress && (
                <div style={{ fontSize: "12.5px", color: "#555", marginTop: "4px" }}>
                  <strong>Shipping Address:</strong> {customer.shippingAddress}
                </div>
              )}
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

          {/* Prominent Support Action Buttons: Contact Us, Chat with Us, Report an Issue */}
          <div style={{ borderTop: "1px solid rgba(0,0,0,0.07)", paddingTop: "16px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
            <div style={{ fontSize: "12.5px", color: "#666", fontWeight: "500" }}>
              Need help with an order, custom request, or return?
            </div>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setContactOpen(true)}
                style={{
                  background: "#fff",
                  color: "#111",
                  border: "1px solid rgba(0,0,0,0.18)",
                  borderRadius: "10px",
                  padding: "10px 16px",
                  fontSize: "13px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                ✉ Contact Us
              </button>
              <button
                type="button"
                onClick={() => setTab("chat")}
                style={{
                  background: tab === "chat" ? "#111" : "#f5f3ff",
                  color: tab === "chat" ? "#fff" : "#5b21b6",
                  border: "1px solid rgba(109,40,217,0.22)",
                  borderRadius: "10px",
                  padding: "10px 16px",
                  fontSize: "13px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                💬 Chat with Us
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("issue");
                  setIssueStep(1);
                  setIssueError("");
                  setIssueSuccess("");
                }}
                style={{
                  background: tab === "issue" ? "#b91c1c" : "#fef2f2",
                  color: tab === "issue" ? "#fff" : "#b91c1c",
                  border: "1px solid rgba(185,28,28,0.28)",
                  borderRadius: "10px",
                  padding: "10px 16px",
                  fontSize: "13px",
                  fontWeight: "700",
                  cursor: "pointer",
                }}
              >
                ⚠ Report an Issue
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div style={{ display: "flex", gap: "8px", marginBottom: "20px", flexWrap: "wrap" }}>
          {[
            { id: "saved", label: `Saved Products (${savedList.length})` },
            { id: "watchlist", label: `Watchlist (${watchList.length})` },
            { id: "orders", label: `Orders & Tracking (${orders.length})` },
            { id: "chat", label: `Chat with Us (${chatTickets.length})` },
            { id: "issue", label: `Report an Issue (${issueTickets.length})` },
            { id: "payments", label: `Payment Methods (${savedMethods.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              style={{
                padding: "10px 16px",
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
                      <span style={{ padding: "3px 10px", borderRadius: "999px", fontSize: "11px", fontWeight: "700", background: String(o.status).toLowerCase() === "delivered" ? "#dcfce7" : "#f3e8ff", color: String(o.status).toLowerCase() === "delivered" ? "#166534" : "#7e22ce", textTransform: "uppercase" }}>
                        {o.status}
                      </span>
                      {o.paymentStatus === "paid" && (
                        <span style={{ padding: "3px 10px", borderRadius: "999px", fontSize: "11px", fontWeight: "700", background: "#dcfce7", color: "#166534" }}>
                          Paid · Stripe
                        </span>
                      )}
                      <div style={{ fontSize: "12px", color: "#777", width: "100%", marginTop: "4px" }}>
                        Placed {new Date(o.createdAt).toLocaleString()} · {o.totalQty} items · {formatMoney(o.total ?? o.subtotal ?? 0)}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      {o.trackingNumber && (
                        <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "8px 12px", borderRadius: "8px", fontSize: "12.5px", color: "#166534" }}>
                          Tracking ({o.carrier || "Carrier"}): <strong>{o.trackingNumber}</strong>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrderId(o.id);
                          setIssueStep(1);
                          setReportedItems([]);
                          setIssueError("");
                          setIssueSuccess("");
                          setTab("issue");
                        }}
                        style={{
                          padding: "8px 12px",
                          borderRadius: "8px",
                          border: "1px solid rgba(185,28,28,0.25)",
                          background: "#fef2f2",
                          color: "#b91c1c",
                          fontSize: "12px",
                          fontWeight: "600",
                          cursor: "pointer",
                        }}
                      >
                        Report an Issue
                      </button>
                    </div>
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
                          {(it.sku || it.selectedSize || it.selectedColor || it.note) && (
                            <div style={{ fontSize: "11px", color: "#666", marginTop: "2px" }}>
                              {[
                                it.sku ? `SKU: ${it.sku}` : "",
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

        {/* Chat with Us Tab */}
        {tab === "chat" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ background: "#fff", borderRadius: "16px", border: "1px solid rgba(0,0,0,0.07)", padding: "24px" }}>
              <h2 style={{ margin: "0 0 6px", fontSize: "18px", fontWeight: "700" }}>
                Chat with Our Support Team
              </h2>
              <p style={{ margin: "0 0 18px", fontSize: "13px", color: "#666" }}>
                Choose an available specialist to start a live support thread or connect via WhatsApp.
              </p>

              {/* Agent Cards */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px", marginBottom: "18px" }}>
                {agents.map((ag) => {
                  const active = selectedAgentId === ag.id;
                  const waDigits = String(ag.whatsappNumber || "").replace(/[^0-9]/g, "");
                  return (
                    <div
                      key={ag.id}
                      onClick={() => setSelectedAgentId(ag.id)}
                      style={{
                        border: active ? "2px solid #3b2314" : "1px solid #e5e5e5",
                        background: active ? "#fffaf5" : "#fafafa",
                        borderRadius: "12px",
                        padding: "14px",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <div style={{ width: "34px", height: "34px", borderRadius: "50%", background: ag.accent || "#3b2314", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700", fontSize: "12px" }}>
                          {ag.initials || ag.name?.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: "700", fontSize: "14px" }}>{ag.name}</div>
                          <div style={{ fontSize: "11.5px", color: "#666" }}>{ag.role}</div>
                        </div>
                      </div>
                      <div style={{ fontSize: "11.5px", color: "#15803d", fontWeight: "600" }}>
                        {ag.availability}
                      </div>
                      {waDigits && (
                        <a
                          href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Hello ${ag.name}, I'm ${customer.name} (${customer.email})`)}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          style={{ fontSize: "12px", color: "#15803d", fontWeight: "600", textDecoration: "underline", marginTop: "2px" }}
                        >
                          Open WhatsApp Chat ↗
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSendChat} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <input
                  type="text"
                  placeholder="Subject (e.g., Custom order request, shipping inquiry)"
                  value={chatSubject}
                  onChange={(e) => setChatSubject(e.target.value)}
                  style={accountInputStyle}
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Write your message to our support agent..."
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  style={{ ...accountInputStyle, resize: "vertical" }}
                />
                {chatError && (
                  <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", borderRadius: "10px", padding: "10px 12px", fontSize: "13px" }}>
                    {chatError}
                  </div>
                )}
                {chatSuccess && (
                  <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", borderRadius: "10px", padding: "10px 12px", fontSize: "13px" }}>
                    {chatSuccess}
                  </div>
                )}
                <div>
                  <button
                    type="submit"
                    disabled={chatSending}
                    style={{
                      background: "#111",
                      color: "#fff",
                      border: "none",
                      borderRadius: "10px",
                      padding: "11px 20px",
                      fontSize: "13.5px",
                      fontWeight: "600",
                      cursor: chatSending ? "not-allowed" : "pointer",
                    }}
                  >
                    {chatSending ? "Sending..." : "Send Message"}
                  </button>
                </div>
              </form>
            </div>

            {/* Existing Support Chats */}
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "700" }}>
                Your Support Conversations ({chatTickets.length})
              </h3>
              {supportLoading && chatTickets.length === 0 ? (
                <div style={{ color: "#666", fontSize: "13.5px" }}>Loading conversations...</div>
              ) : chatTickets.length === 0 ? (
                <div style={{ background: "#fff", borderRadius: "14px", padding: "24px", color: "#777", fontSize: "13.5px" }}>
                  No support chats yet. Start a conversation above!
                </div>
              ) : (
                chatTickets.map((msg) => {
                  const thread = Array.isArray(msg.thread) ? msg.thread : [];
                  return (
                    <div key={msg.id} style={{ background: "#fff", borderRadius: "14px", border: "1px solid rgba(0,0,0,0.08)", padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <div>
                          <strong style={{ fontSize: "14.5px" }}>{msg.subject}</strong>
                          <span style={{ fontSize: "12px", color: "#666", marginLeft: "8px" }}>
                            with {msg.agentName}
                          </span>
                        </div>
                        <span style={{ fontSize: "11px", fontWeight: "700", padding: "3px 10px", borderRadius: "999px", background: msg.status === "Replied" || msg.status === "Resolved" ? "#dcfce7" : "#fef3c7", color: msg.status === "Replied" || msg.status === "Resolved" ? "#166534" : "#92400e" }}>
                          {msg.status}
                        </span>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", background: "#f9fafb", borderRadius: "10px", padding: "12px" }}>
                        {thread.map((t) => (
                          <div
                            key={t.id}
                            style={{
                              alignSelf: t.sender === "customer" ? "flex-end" : "flex-start",
                              maxWidth: "82%",
                              background: t.sender === "customer" ? "#3b2314" : "#fff",
                              color: t.sender === "customer" ? "#fff" : "#111",
                              border: t.sender === "customer" ? "none" : "1px solid #e5e7eb",
                              borderRadius: "10px",
                              padding: "8px 12px",
                            }}
                          >
                            <div style={{ fontSize: "10.5px", opacity: 0.75, marginBottom: "2px" }}>
                              {t.senderName} · {new Date(t.createdAt).toLocaleString()}
                            </div>
                            <div style={{ fontSize: "13px", whiteSpace: "pre-wrap" }}>{t.text}</div>
                          </div>
                        ))}
                      </div>

                      <div style={{ display: "flex", gap: "8px" }}>
                        <input
                          type="text"
                          placeholder="Reply in this conversation..."
                          value={replyDrafts[msg.id] || ""}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleReplyThread(msg);
                            }
                          }}
                          style={accountInputStyle}
                        />
                        <button
                          type="button"
                          disabled={replyingThreadId === msg.id || !(replyDrafts[msg.id] || "").trim()}
                          onClick={() => handleReplyThread(msg)}
                          style={{
                            background: "#111",
                            color: "#fff",
                            border: "none",
                            borderRadius: "10px",
                            padding: "10px 16px",
                            fontSize: "13px",
                            fontWeight: "600",
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {replyingThreadId === msg.id ? "Sending..." : "Send"}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Report an Issue Multi-Step Wizard Tab */}
        {tab === "issue" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ background: "#fff", borderRadius: "16px", border: "1px solid rgba(0,0,0,0.08)", padding: "24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px", marginBottom: "18px" }}>
                <div>
                  <h2 style={{ margin: "0 0 4px", fontSize: "19px", fontWeight: "700" }}>
                    Report an Issue or Request a Return
                  </h2>
                  <p style={{ margin: 0, fontSize: "13px", color: "#666" }}>
                    Only orders with status <strong>Delivered</strong> can open an item issue or return report.
                  </p>
                </div>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {[
                    { step: 1, label: "1. Order" },
                    { step: 2, label: "2. Item & Variation" },
                    { step: 3, label: "3. Explanation (600+)" },
                  ].map((s) => (
                    <span
                      key={s.step}
                      style={{
                        padding: "5px 11px",
                        borderRadius: "999px",
                        fontSize: "12px",
                        fontWeight: "700",
                        background: issueStep === s.step ? "#111" : issueStep > s.step ? "#dcfce7" : "#f3f4f6",
                        color: issueStep === s.step ? "#fff" : issueStep > s.step ? "#166534" : "#666",
                      }}
                    >
                      {s.label}
                    </span>
                  ))}
                </div>
              </div>

              {issueSuccess && (
                <div style={{ background: "#dcfce7", border: "1px solid #86efac", color: "#166534", borderRadius: "12px", padding: "12px 16px", fontSize: "13.5px", fontWeight: "600", marginBottom: "16px" }}>
                  {issueSuccess}
                </div>
              )}
              {issueError && (
                <div style={{ background: "#fee2e2", border: "1px solid #fca5a5", color: "#991b1b", borderRadius: "12px", padding: "12px 16px", fontSize: "13.5px", fontWeight: "600", marginBottom: "16px" }}>
                  {issueError}
                </div>
              )}

              {orders.length === 0 ? (
                <div style={{ background: "#fafafa", borderRadius: "12px", padding: "24px", textAlign: "center", color: "#666", fontSize: "14px" }}>
                  You have no placed orders yet. Once an order is placed and delivered, you can report an issue here.
                </div>
              ) : (
                <>
                  {/* STEP 1: Select Order */}
                  {issueStep === 1 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "12.5px", fontWeight: "700", color: "#333", marginBottom: "6px" }}>
                          Select Your Order Number (with Order Total)
                        </label>
                        <select
                          value={effectiveOrderId}
                          onChange={(e) => handleSelectOrderForIssue(e.target.value)}
                          style={accountInputStyle}
                        >
                          {orders.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.orderNumber} — {formatMoney(o.total ?? o.subtotal ?? 0)} ({o.status || "Pending"})
                            </option>
                          ))}
                        </select>
                      </div>

                      {selectedOrder && !isSelectedOrderDelivered && (
                        <div style={{
                          background: "#fffbeb",
                          border: "1px solid #fcd34d",
                          color: "#92400e",
                          borderRadius: "12px",
                          padding: "16px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "6px",
                        }}>
                          <div style={{ fontSize: "15px", fontWeight: "700" }}>
                            Your order it&apos;s on way
                          </div>
                          <div style={{ fontSize: "13px" }}>
                            Order <strong>{selectedOrder.orderNumber}</strong> currently has status{" "}
                            <strong>{selectedOrder.status || "Pending"}</strong>. You can submit an item issue or return report once its status is <strong>Delivered</strong>.
                          </div>
                          {selectedOrder.trackingNumber && (
                            <div style={{ fontSize: "12.5px" }}>
                              Tracking ({selectedOrder.carrier || "Carrier"}): <strong>{selectedOrder.trackingNumber}</strong>
                            </div>
                          )}
                        </div>
                      )}

                      {selectedOrder && isSelectedOrderDelivered && (
                        <div style={{
                          background: "#f0fdf4",
                          border: "1px solid #86efac",
                          color: "#166534",
                          borderRadius: "12px",
                          padding: "14px 16px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "12px",
                        }}>
                          <div>
                            <div style={{ fontSize: "14px", fontWeight: "700" }}>
                              Order {selectedOrder.orderNumber} · {formatMoney(selectedOrder.total ?? selectedOrder.subtotal ?? 0)} (Delivered)
                            </div>
                            <div style={{ fontSize: "12.5px", marginTop: "2px" }}>
                              {(selectedOrder.items || []).length} product line(s) eligible for issue/return reporting.
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleProceedToStep2}
                            style={{
                              background: "#111",
                              color: "#fff",
                              border: "none",
                              borderRadius: "10px",
                              padding: "11px 18px",
                              fontSize: "13.5px",
                              fontWeight: "600",
                              cursor: "pointer",
                            }}
                          >
                            Next Step: Choose Item &amp; Variation →
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* STEP 2: Select Item(s), SKU & Variation */}
                  {issueStep === 2 && selectedOrder && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      <div style={{ fontSize: "13px", color: "#555", background: "#f9fafb", padding: "10px 14px", borderRadius: "10px", border: "1px solid #e5e7eb" }}>
                        Reporting for Order <strong>{selectedOrder.orderNumber}</strong> · Total:{" "}
                        <strong>{formatMoney(selectedOrder.total ?? selectedOrder.subtotal ?? 0)}</strong>
                      </div>

                      {reportedItems.map((row, rowIdx) => {
                        const orderItems = Array.isArray(selectedOrder.items) ? selectedOrder.items : [];
                        const currentOrderItem = orderItems[row.itemIndex] || orderItems[0];
                        const variationOpts = buildVariationOptions(currentOrderItem, catalogProducts);
                        return (
                          <div key={rowIdx} style={{ border: "1px solid #e5e7eb", borderRadius: "12px", padding: "16px", background: "#fafafa", display: "flex", flexDirection: "column", gap: "12px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <strong style={{ fontSize: "13.5px" }}>Item #{rowIdx + 1}</strong>
                              {reportedItems.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveReportedItem(rowIdx)}
                                  style={{ background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "8px", padding: "5px 10px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                                >
                                  Remove
                                </button>
                              )}
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
                              <div>
                                <label style={fieldLabelStyle}>Select Product from Order *</label>
                                <select
                                  value={row.itemIndex}
                                  onChange={(e) => handleChangeReportedItem(rowIdx, e.target.value)}
                                  style={accountInputStyle}
                                >
                                  {orderItems.map((it, idx) => (
                                    <option key={idx} value={idx}>
                                      {it.title} (Qty: {it.qty || 1})
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label style={fieldLabelStyle}>Product SKU</label>
                                <input
                                  type="text"
                                  readOnly
                                  value={row.sku || "N/A"}
                                  style={{ ...accountInputStyle, background: "#f3f4f6", color: "#444", fontFamily: "monospace" }}
                                />
                              </div>

                              <div>
                                <label style={fieldLabelStyle}>Product Variation *</label>
                                <select
                                  value={row.variation}
                                  onChange={(e) => handleChangeReportedVariation(rowIdx, e.target.value)}
                                  style={accountInputStyle}
                                >
                                  {variationOpts.map((v) => (
                                    <option key={v} value={v}>
                                      {v}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {((selectedOrder.items || []).length > 1 || (Number(selectedOrder.totalQty) || 0) > 1) && (
                        <div>
                          <button
                            type="button"
                            onClick={handleAddAnotherItem}
                            style={{
                              background: "#fff",
                              color: "#111",
                              border: "1px dashed #9ca3af",
                              borderRadius: "10px",
                              padding: "10px 16px",
                              fontSize: "13px",
                              fontWeight: "600",
                              cursor: "pointer",
                            }}
                          >
                            + Add Another Product / Item from This Order
                          </button>
                        </div>
                      )}

                      <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap", paddingTop: "6px" }}>
                        <button
                          type="button"
                          onClick={() => setIssueStep(1)}
                          style={{ background: "#fff", border: "1px solid #d1d5db", color: "#333", borderRadius: "10px", padding: "10px 16px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                        >
                          ← Back to Order Selection
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIssueError("");
                            setIssueStep(3);
                          }}
                          style={{ background: "#111", color: "#fff", border: "none", borderRadius: "10px", padding: "11px 20px", fontSize: "13.5px", fontWeight: "600", cursor: "pointer" }}
                        >
                          Next Step: Explain Return / Issue →
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STEP 3: Explanation (min 600 chars) & Submit */}
                  {issueStep === 3 && selectedOrder && (
                    <form onSubmit={handleSubmitIssueReport} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      <div style={{ background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: "12px", padding: "14px", fontSize: "13px", display: "flex", flexDirection: "column", gap: "6px" }}>
                        <div>
                          <strong>Order:</strong> {selectedOrder.orderNumber} · <strong>Total:</strong>{" "}
                          {formatMoney(selectedOrder.total ?? selectedOrder.subtotal ?? 0)}
                        </div>
                        <div>
                          <strong>Selected Items ({reportedItems.length}):</strong>
                          <ul style={{ margin: "6px 0 0", paddingLeft: "18px" }}>
                            {reportedItems.map((it, idx) => (
                              <li key={idx}>
                                {it.title} — SKU: <code>{it.sku || "N/A"}</code> — Variation: <strong>{it.variation}</strong>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", flexWrap: "wrap", gap: "8px" }}>
                          <label style={{ fontSize: "13px", fontWeight: "700", color: "#111" }}>
                            Explain Why You Are Requesting a Return or Reporting This Issue *
                          </label>
                          <span style={{
                            fontSize: "12px",
                            fontWeight: "700",
                            color: explanationLength >= MIN_ISSUE_CHARS ? "#15803d" : "#b91c1c",
                          }}>
                            {explanationLength} / {MIN_ISSUE_CHARS} min characters
                          </span>
                        </div>
                        <textarea
                          required
                          rows={7}
                          value={issueExplanation}
                          onChange={(e) => setIssueExplanation(e.target.value)}
                          placeholder="Please describe the exact issue in detail (condition upon arrival, sizing/variation mismatch, defect details, packaging, and why you are requesting a return or resolution — minimum 600 characters)..."
                          style={{ ...accountInputStyle, resize: "vertical", lineHeight: "1.55" }}
                        />
                        <div style={{ height: "6px", background: "#e5e7eb", borderRadius: "999px", overflow: "hidden", marginTop: "8px" }}>
                          <div style={{ height: "100%", width: `${explanationPct}%`, background: explanationLength >= MIN_ISSUE_CHARS ? "#16a34a" : "#dc2626", transition: "width 0.2s ease" }} />
                        </div>
                        <div style={{ fontSize: "12px", color: explanationLength >= MIN_ISSUE_CHARS ? "#15803d" : "#666", marginTop: "5px" }}>
                          {explanationLength >= MIN_ISSUE_CHARS
                            ? "Minimum 600 characters met — ready to submit."
                            : `${MIN_ISSUE_CHARS - explanationLength} more character(s) required before you can submit.`}
                        </div>
                      </div>

                      <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => setIssueStep(2)}
                          style={{ background: "#fff", border: "1px solid #d1d5db", color: "#333", borderRadius: "10px", padding: "10px 16px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                        >
                          ← Back to Items
                        </button>
                        <button
                          type="submit"
                          disabled={issueSubmitting || explanationLength < MIN_ISSUE_CHARS}
                          style={{
                            background: explanationLength >= MIN_ISSUE_CHARS ? "#b91c1c" : "#d4d4d8",
                            color: "#fff",
                            border: "none",
                            borderRadius: "10px",
                            padding: "12px 22px",
                            fontSize: "13.5px",
                            fontWeight: "700",
                            cursor: issueSubmitting || explanationLength < MIN_ISSUE_CHARS ? "not-allowed" : "pointer",
                          }}
                        >
                          {issueSubmitting ? "Submitting Report..." : "Submit Issue Report"}
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>

            {/* Previously Submitted Issue Reports */}
            {issueTickets.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "700" }}>
                  Your Submitted Issue Reports ({issueTickets.length})
                </h3>
                {issueTickets.map((ticket) => (
                  <div key={ticket.id} style={{ background: "#fff", borderRadius: "14px", border: "1px solid rgba(185,28,28,0.2)", padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                      <div>
                        <strong style={{ fontSize: "14.5px" }}>{ticket.subject}</strong>
                        <span style={{ fontSize: "12px", color: "#666", marginLeft: "8px" }}>
                          {new Date(ticket.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <span style={{ fontSize: "11px", fontWeight: "700", padding: "3px 10px", borderRadius: "999px", background: ticket.status === "Resolved" || ticket.status === "Replied" ? "#dcfce7" : "#fee2e2", color: ticket.status === "Resolved" || ticket.status === "Replied" ? "#166534" : "#991b1b" }}>
                        {ticket.status}
                      </span>
                    </div>

                    {Array.isArray(ticket.reportedItems) && ticket.reportedItems.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                        {ticket.reportedItems.map((it, idx) => (
                          <div key={idx} style={{ background: "#fafafa", border: "1px solid #eee", borderRadius: "8px", padding: "6px 10px", fontSize: "12px" }}>
                            <strong>{it.title}</strong> · SKU: <code>{it.sku || "N/A"}</code> · {it.variation}
                          </div>
                        ))}
                      </div>
                    )}

                    {ticket.explanation && (
                      <div style={{ fontSize: "12.5px", color: "#444", background: "#f9fafb", padding: "10px 12px", borderRadius: "8px", whiteSpace: "pre-wrap" }}>
                        {ticket.explanation}
                      </div>
                    )}

                    {ticket.reply && (
                      <div style={{ fontSize: "12.5px", color: "#166534", background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "10px 12px", borderRadius: "8px" }}>
                        <strong>Support Reply ({ticket.agentName}):</strong> {ticket.reply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Saved Payment Methods Tab */}
        {tab === "payments" && (
          <div style={{ display: "grid", gap: "18px" }}>
            <div style={{ background: "#fff", borderRadius: "16px", padding: "24px", border: "1px solid rgba(0,0,0,0.07)" }}>
              <h2 style={{ fontSize: "18px", fontWeight: "700", margin: "0 0 6px", color: "#111" }}>
                Saved Payment Methods
              </h2>
              <p style={{ fontSize: "13px", color: "#555", margin: "0 0 16px", lineHeight: "1.5" }}>
                Save your preferred checkout option for faster ordering. For your security, full card numbers and CVV
                codes are <strong>never</strong> stored on our servers — cards are vaulted directly with Stripe.
              </p>

              {paymentsNotice && (
                <div style={{ padding: "10px 14px", borderRadius: "10px", background: "#ecfdf5", border: "1px solid #86efac", color: "#166534", fontSize: "13px", marginBottom: "12px" }}>
                  {paymentsNotice}
                </div>
              )}
              {paymentsError && (
                <div style={{ padding: "10px 14px", borderRadius: "10px", background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b", fontSize: "13px", marginBottom: "12px" }}>
                  {paymentsError}
                </div>
              )}

              {/* Default Gateway Preference */}
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap", marginBottom: "18px" }}>
                <span style={{ fontSize: "13px", fontWeight: "600", color: "#333" }}>Default checkout:</span>
                {["stripe", "paypal"].map((gw) => {
                  const active = defaultGateway === gw;
                  return (
                    <button
                      key={gw}
                      type="button"
                      disabled={paymentsBusy}
                      onClick={() => handleSetDefaultGateway(gw)}
                      style={{
                        padding: "7px 14px",
                        borderRadius: "999px",
                        border: active ? "1px solid #3b2314" : "1px solid #d1d5db",
                        background: active ? "#3b2314" : "#fff",
                        color: active ? "#fff" : "#333",
                        fontSize: "12.5px",
                        fontWeight: "600",
                        cursor: "pointer",
                      }}
                    >
                      {gw === "stripe" ? "Stripe / Card" : "PayPal"}
                    </button>
                  );
                })}
              </div>

              {/* Actions */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "14px" }}>
                <div style={{ padding: "16px", borderRadius: "12px", background: "#fafafa", border: "1px solid #e5e5e5" }}>
                  <div style={{ fontSize: "14px", fontWeight: "700", color: "#111", marginBottom: "6px" }}>
                    Link Card via Stripe
                  </div>
                  <p style={{ fontSize: "12px", color: "#666", margin: "0 0 12px" }}>
                    Redirects securely to Stripe to verify and save your card brand &amp; last 4 digits only.
                  </p>
                  <button
                    type="button"
                    disabled={paymentsBusy || !stripeSetupAvailable}
                    onClick={handleStartStripeSetup}
                    style={{
                      padding: "9px 16px",
                      borderRadius: "8px",
                      border: "none",
                      background: stripeSetupAvailable ? "#111" : "#9ca3af",
                      color: "#fff",
                      fontSize: "13px",
                      fontWeight: "600",
                      cursor: stripeSetupAvailable ? "pointer" : "not-allowed",
                    }}
                  >
                    {stripeSetupAvailable ? "Link Card via Stripe" : "Stripe unavailable"}
                  </button>
                </div>

                <form
                  onSubmit={handleAddPaypal}
                  style={{ padding: "16px", borderRadius: "12px", background: "#fafafa", border: "1px solid #e5e5e5" }}
                >
                  <div style={{ fontSize: "14px", fontWeight: "700", color: "#111", marginBottom: "6px" }}>
                    Save PayPal Email
                  </div>
                  <p style={{ fontSize: "12px", color: "#666", margin: "0 0 10px" }}>
                    Store your preferred PayPal email address for quick reference at checkout.
                  </p>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="email"
                      required
                      value={paypalEmailInput}
                      onChange={(e) => setPaypalEmailInput(e.target.value)}
                      placeholder="you@paypal.com"
                      style={{ ...accountInputStyle, padding: "8px 10px", fontSize: "13px" }}
                    />
                    <button
                      type="submit"
                      disabled={paymentsBusy}
                      style={{
                        padding: "8px 14px",
                        borderRadius: "8px",
                        border: "none",
                        background: "#0070ba",
                        color: "#fff",
                        fontSize: "13px",
                        fontWeight: "600",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Save
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <div style={{ background: "#fff", borderRadius: "16px", padding: "22px", border: "1px solid rgba(0,0,0,0.07)" }}>
              <h3 style={{ fontSize: "15px", fontWeight: "700", margin: "0 0 12px", color: "#111" }}>
                Your Linked Methods
              </h3>
              {paymentsLoading ? (
                <div style={{ fontSize: "13px", color: "#666" }}>Loading saved methods...</div>
              ) : savedMethods.length === 0 ? (
                <div style={{ fontSize: "13px", color: "#666" }}>No saved payment methods yet.</div>
              ) : (
                <div style={{ display: "grid", gap: "10px" }}>
                  {savedMethods.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        padding: "12px 14px",
                        borderRadius: "10px",
                        background: "#fafafa",
                        border: "1px solid #e5e5e5",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: "13.5px", fontWeight: "700", color: "#111" }}>
                          {m.label}
                        </div>
                        <div style={{ fontSize: "11.5px", color: "#666" }}>
                          {m.type === "stripe_card"
                            ? `Expires ${m.expMonth}/${m.expYear} · Secured by Stripe`
                            : "PayPal email preference"}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={paymentsBusy}
                        onClick={() => handleRemovePaymentMethod(m.id)}
                        style={{
                          background: "#fef2f2",
                          border: "1px solid #fca5a5",
                          color: "#b91c1c",
                          borderRadius: "8px",
                          padding: "6px 12px",
                          fontSize: "12px",
                          fontWeight: "600",
                          cursor: "pointer",
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <ContactModal
        isOpen={contactOpen}
        onClose={() => setContactOpen(false)}
        initialName={customer.name || ""}
        initialEmail={customer.email || ""}
      />
    </div>
  );
}

const accountInputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  borderRadius: "10px",
  border: "1px solid #d1d5db",
  background: "#fff",
  color: "#111",
  fontSize: "13.5px",
  outline: "none",
  fontFamily: "inherit",
};

const fieldLabelStyle = {
  display: "block",
  fontSize: "11.5px",
  fontWeight: "600",
  color: "#555",
  marginBottom: "5px",
};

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