import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useStorefront } from "@/context/StorefrontContext";

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
};

const modalVariants = {
  hidden: { y: 50, opacity: 0, scale: 0.95 },
  visible: {
    y: 0,
    opacity: 1,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 300,
      damping: 25,
    },
  },
  exit: {
    y: 30,
    opacity: 0,
    scale: 0.95,
    transition: {
      duration: 0.2,
    },
  },
};

export default function ContactModal({ isOpen, onClose, initialName = "", initialEmail = "" }) {
  const { t, isDark } = useStorefront();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  React.useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      if (initialName) setName((prev) => prev || initialName);
      if (initialEmail) setEmail((prev) => prev || initialEmail);
      setError(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [isOpen, initialName, initialEmail]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) return setError("Please enter your name.");
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email)) return setError("Please enter a valid email address.");
    if (!message.trim()) return setError("Please write a message.");

    setLoading(true);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Something went wrong. Please try again.");
      }

      setSuccess(true);
      setName("");
      setEmail("");
      setMessage("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const baseFieldStyle = {
    padding: "12px 16px",
    borderRadius: "14px",
    border: isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.1)",
    background: isDark ? "#1d1d24" : "rgba(255,255,255,0.65)",
    color: isDark ? "#f5f5f4" : "#111",
    fontSize: "14px",
    outline: "none",
    transition: "border 0.2s ease, background 0.2s ease",
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="contact-overlay"
          data-hbs-modal-blocking="true"
          initial="hidden"
          animate="visible"
          exit="hidden"
          variants={overlayVariants}
          style={{
            position: "fixed",
            inset: 0,
            background: isDark ? "rgba(0, 0, 0, 0.7)" : "rgba(0, 0, 0, 0.18)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
            padding: "20px",
          }}
          onClick={onClose}
        >
          <motion.div
            key="contact-modal"
            variants={modalVariants}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: isDark
                ? "linear-gradient(135deg, rgba(22, 22, 28, 0.96) 0%, rgba(16, 16, 20, 0.94) 100%)"
                : "linear-gradient(135deg, rgba(255, 255, 255, 0.75) 0%, rgba(255, 255, 255, 0.55) 100%)",
              backdropFilter: "blur(40px) saturate(180%)",
              WebkitBackdropFilter: "blur(40px) saturate(180%)",
              border: isDark ? "1px solid rgba(255, 255, 255, 0.14)" : "1px solid rgba(255, 255, 255, 0.55)",
              borderRadius: "28px",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.2)",
              padding: "36px",
              width: "100%",
              maxWidth: "460px",
              position: "relative",
              color: isDark ? "#f5f5f4" : "#111",
            }}
          >
            {/* Close Button */}
            <button
              onClick={onClose}
              aria-label={t("prod.close")}
              style={{
                position: "absolute",
                top: "20px",
                right: "20px",
                border: "none",
                background: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)",
                borderRadius: "50%",
                width: "36px",
                height: "36px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: isDark ? "#f5f5f4" : "#333",
                transition: "background 0.2s ease",
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>

            {success ? (
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                style={{ textAlign: "center", padding: "20px 0" }}
              >
                <div style={{
                  width: "64px",
                  height: "64px",
                  borderRadius: "50%",
                  background: "rgba(0, 200, 100, 0.14)",
                  color: "#22c55e",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px auto",
                }}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <h3 style={{
                  fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
                  fontSize: "20px",
                  fontWeight: "700",
                  color: isDark ? "#f5f5f4" : "#111",
                  marginBottom: "8px",
                  letterSpacing: "-0.01em",
                }}>
                  {t("contact.sentSuccess")}
                </h3>
                <button
                  onClick={() => {
                    setSuccess(false);
                    onClose();
                  }}
                  style={{
                    background: isDark ? "#3b2314" : "#000",
                    color: isDark ? "#f8f3ed" : "#fff",
                    border: "none",
                    borderRadius: "20px",
                    padding: "10px 24px",
                    fontSize: "14px",
                    fontWeight: "600",
                    cursor: "pointer",
                  }}
                >
                  {t("prod.close")}
                </button>
              </motion.div>
            ) : (
              <>
                <h2 style={{
                  fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
                  fontSize: "24px",
                  fontWeight: "700",
                  color: isDark ? "#f5f5f4" : "#111",
                  marginBottom: "6px",
                  letterSpacing: "-0.02em",
                }}>
                  {t("contact.title")}
                </h2>
                <p style={{
                  fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
                  fontSize: "14px",
                  color: isDark ? "#a1a1aa" : "#555",
                  marginBottom: "24px",
                }}>
                  {t("contact.subtitle")}
                </p>

                <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "600", color: isDark ? "#d4d4d8" : "#444" }}>
                      {t("contact.name")}
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t("contact.name")}
                      disabled={loading}
                      style={baseFieldStyle}
                    />
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "600", color: isDark ? "#d4d4d8" : "#444" }}>
                      {t("contact.email")}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your@email.com"
                      disabled={loading}
                      style={baseFieldStyle}
                    />
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "600", color: isDark ? "#d4d4d8" : "#444" }}>
                      {t("contact.message")}
                    </label>
                    <textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={t("contact.message")}
                      rows="4"
                      disabled={loading}
                      style={{ ...baseFieldStyle, resize: "none" }}
                    />
                  </div>

                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      style={{ color: isDark ? "#fca5a5" : "#d32f2f", fontSize: "13px", fontWeight: "500", marginTop: "4px" }}
                    >
                      {error}
                    </motion.div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    style={{
                      background: isDark ? "#3b2314" : "#000",
                      color: isDark ? "#f8f3ed" : "#fff",
                      border: isDark ? "1px solid rgba(214, 184, 156, 0.3)" : "none",
                      borderRadius: "16px",
                      padding: "14px",
                      fontSize: "15px",
                      fontWeight: "600",
                      cursor: loading ? "not-allowed" : "pointer",
                      marginTop: "12px",
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      gap: "8px",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.16)",
                      transition: "opacity 0.2s ease",
                    }}
                  >
                    {loading ? (
                      <>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="spinner" style={{ animation: "spin 1s linear infinite" }}>
                          <line x1="12" y1="2" x2="12" y2="6"></line>
                          <line x1="12" y1="18" x2="12" y2="22"></line>
                          <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line>
                          <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line>
                          <line x1="2" y1="12" x2="6" y2="12"></line>
                          <line x1="18" y1="12" x2="22" y2="12"></line>
                          <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line>
                          <line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line>
                        </svg>
                        {t("cart.processing")}
                      </>
                    ) : (
                      t("contact.send")
                    )}
                  </button>
                </form>
              </>
            )}
          </motion.div>

          <style>{`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

