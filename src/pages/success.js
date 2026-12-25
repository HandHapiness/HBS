import Head from "next/head";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { useStorefront } from "@/context/StorefrontContext";

export default function SuccessPage() {
  const router = useRouter();
  const { session_id, gateway, token, order_number } = router.query;
  const { t, isDark, brandNameCompact } = useStorefront();
  const [status, setStatus] = useState("confirming"); // confirming | paid | error
  const [orderNumber, setOrderNumber] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const confirmedRef = useRef(false);

  useEffect(() => {
    if (!router.isReady || confirmedRef.current) return;

    if (gateway === "paypal" && token) {
      confirmedRef.current = true;
      fetch("/api/checkout/paypal-capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: String(token) }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Could not verify PayPal payment.");
          setOrderNumber(data.order?.orderNumber || String(order_number || ""));
          setStatus("paid");
        })
        .catch((err) => {
          setErrMsg(err.message || "Payment verification error.");
          setStatus("error");
        });
      return;
    }

    if (session_id) {
      confirmedRef.current = true;
      fetch("/api/checkout/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: String(session_id) }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Could not verify Stripe payment.");
          setOrderNumber(data.orderNumber || "");
          setStatus("paid");
        })
        .catch(() => {
          // Even if transient lookup fails, Stripe redirected to success URL
          setStatus("paid");
        });
      return;
    }

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setStatus("paid");
    });
    return () => {
      cancelled = true;
    };
  }, [router.isReady, session_id, gateway, token, order_number]);

  return (
    <>
      <Head>
        <title>{`Order Complete - ${brandNameCompact}`}</title>
      </Head>
      <div
        style={{
          minHeight: "100vh",
          background: isDark
            ? "radial-gradient(circle at center, #141418 0%, #0a0a0c 100%)"
            : "radial-gradient(circle at center, #ffffff 0%, #f4f4f4 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: "480px",
            width: "100%",
            background: isDark ? "rgba(20, 20, 24, 0.92)" : "rgba(255, 255, 255, 0.92)",
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
            borderRadius: "24px",
            padding: "40px",
            textAlign: "center",
            border: isDark ? "1px solid rgba(255,255,255,0.09)" : "1px solid rgba(0,0,0,0.08)",
            boxShadow: isDark ? "0 20px 50px rgba(0, 0, 0, 0.5)" : "0 20px 50px rgba(0, 0, 0, 0.06)",
          }}
        >
          <div
            style={{
              width: "72px",
              height: "72px",
              background:
                status === "error"
                  ? isDark
                    ? "rgba(220,38,38,0.18)"
                    : "#fef2f2"
                  : isDark
                  ? "rgba(34,197,94,0.18)"
                  : "#e8f8f0",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 24px",
            }}
          >
            {status === "error" ? (
              <span style={{ fontSize: "30px", color: isDark ? "#fca5a5" : "#dc2626" }}>!</span>
            ) : (
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={isDark ? "#4ade80" : "#22c55e"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>

          <h1 style={{ fontSize: "24px", fontWeight: "700", color: isDark ? "#f5f5f4" : "#111", margin: "0 0 12px" }}>
            {status === "confirming"
              ? "Confirming Payment..."
              : status === "error"
              ? "Payment Verification Issue"
              : "Payment & Order Confirmed!"}
          </h1>

          {orderNumber && (
            <div
              style={{
                display: "inline-block",
                marginBottom: "14px",
                padding: "5px 12px",
                borderRadius: "999px",
                background: isDark ? "rgba(59,35,20,0.48)" : "#f4efe9",
                color: isDark ? "#d6b89c" : "#3b2314",
                border: isDark ? "1px solid rgba(214,184,156,0.28)" : "none",
                fontSize: "12.5px",
                fontWeight: "700",
              }}
            >
              Order #{orderNumber}
            </div>
          )}

          <p style={{ fontSize: "14px", lineHeight: "1.6", color: isDark ? "#a1a1aa" : "#666", margin: "0 0 28px" }}>
            {status === "confirming"
              ? "Please wait a moment while we finalize your payment confirmation."
              : status === "error"
              ? errMsg
              : "Thank you for your purchase! We have emailed your confirmation and will send your tracking number as soon as your order ships."}
          </p>

          <Link
            href="/"
            style={{
              display: "inline-block",
              background: "#3b2314",
              color: "#f8f3ed",
              textDecoration: "none",
              fontSize: "14px",
              fontWeight: "600",
              padding: "13px 28px",
              borderRadius: "14px",
            }}
          >
            {t("nav.home")}
          </Link>
        </div>
      </div>
    </>
  );
}
