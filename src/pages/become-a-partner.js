// src/pages/become-a-partner.js
import { useState } from "react";
import Link from "next/link";
import PolicyLayout, { PolicySection } from "@/components/PolicyLayout";
import { useStorefront } from "@/context/StorefrontContext";

const REQUEST_TYPES = [
  "CSV Product Feed & Clean Image Links",
  "Wholesale 50% Off Account",
  "Custom / Private-Label Logo Quote",
  "Retail Boutique Partnership",
  "Other Inquiry",
];

export default function BecomeAPartnerPage() {
  const { t, isDark, brandNameCompact } = useStorefront();
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [requestType, setRequestType] = useState(REQUEST_TYPES[0]);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const inputStyle = {
    width: "100%",
    padding: "11px 13px",
    borderRadius: "10px",
    border: isDark ? "1px solid rgba(255,255,255,0.16)" : "1px solid rgba(0,0,0,0.16)",
    background: isDark ? "#1d1d24" : "#ffffff",
    color: isDark ? "#f5f5f4" : "#1a1a1a",
    fontSize: "14px",
    outline: "none",
    boxSizing: "border-box",
  };

  const labelStyle = {
    display: "block",
    fontSize: "12.5px",
    fontWeight: "600",
    color: isDark ? "#d6b89c" : "#2c1a0e",
    marginBottom: "6px",
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/partner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          company: company.trim(),
          email: email.trim(),
          phone: phone.trim(),
          requestType,
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send your message.");
      setSuccessMessage(
        data.message || "We have received your message and will reply to you within 48 hours maximum."
      );
      setName("");
      setCompany("");
      setEmail("");
      setPhone("");
      setMessage("");
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PolicyLayout
      title={t("partner.title")}
      subtitle="Wholesale pricing (50% off), clean CSV catalogs for retailers, private-label custom logo production, and full transparency about our AI-optimized real product photography."
      lastUpdated="December 23, 2026"
    >
      <PolicySection heading="1. AI-Optimized Real Product Images (Transparency Policy)">
        <p>
          All product photos shown on <strong>{brandNameCompact}</strong> are <strong>real photographs</strong> of our
          physical handcrafted items—they are <strong>not AI-generated</strong>. To give our customers and retail
          partners clean, studio-grade visuals, we apply careful AI-assisted optimization solely to improve:
        </p>
        <ul>
          <li>Lighting balance and exposure consistency</li>
          <li>Natural leather, raffia, and woven texture clarity</li>
          <li>Accurate color temperature and clean neutral backgrounds</li>
        </ul>
        <p>
          The images match the physical product by <strong>more than 80%</strong>. The reason they cannot be 100%
          identical is natural: raw photographs taken on standard cameras in workshop lighting cannot capture the same
          crisp studio presentation as enhanced images, and every handmade item also carries slight organic variations
          in grain, weave, and stitching.
        </p>
        <p style={{ fontSize: "13px", color: isDark ? "#a1a1aa" : "#555" }}>
          This transparency policy is also documented in our{" "}
          <Link href="/privacy-policy" style={{ color: isDark ? "#d6b89c" : "#3b2314", fontWeight: "600" }}>
            Privacy Policy
          </Link>
          .
        </p>
      </PolicySection>

      <PolicySection heading="2. No-Logo Guarantee & Custom Private-Label Logo">
        <p>
          When you order from {brandNameCompact}—whether as a retail shopper or a wholesale partner—your physical
          products arrive <strong>without our website logo</strong> so they integrate effortlessly into your store or
          brand.
        </p>
        <ul>
          <li>
            <strong>Default shipping:</strong> Clean, unbranded artisan items with zero website watermark or logo.
          </li>
          <li>
            <strong>Personalized / Private-Label Logo:</strong> We can emboss, stamp, or attach your own brand logo on
            selected products for an <strong>additional fee</strong>.
          </li>
          <li>
            <strong>Pricing:</strong> Custom logo pricing varies depending on your logo&rsquo;s shape, size, and
            material requirements. Simply send us your logo using the form below (or by email) and our workshop team
            will prepare a tailored quote.
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="3. Free Retailer CSV Export & Clean Image Links">
        <p>
          If you are a retailer, boutique, or online store ready to list our collection, contact us below and we will
          send you a ready-to-import <strong>CSV catalog file</strong> containing:
        </p>
        <ul>
          <li>Complete product titles, SKUs, categories, and detailed descriptions</li>
          <li>Retail and 50% off wholesale pricing</li>
          <li>
            Direct links to <strong>clean, un-watermarked main images and gallery images</strong> ready for Shopify,
            WooCommerce, Etsy, or your own storefront
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="4. Contact Our Partnership Team">
        <p>
          Tell us about your store, request your CSV feed, or ask for a custom logo quote.{" "}
          <strong>We reply within 48 hours maximum.</strong>
        </p>

        {successMessage ? (
          <div
            style={{
              marginTop: "16px",
              padding: "18px 20px",
              borderRadius: "14px",
              background: isDark ? "rgba(22, 101, 52, 0.25)" : "#ecfdf5",
              border: isDark ? "1px solid rgba(134, 239, 172, 0.4)" : "1px solid #86efac",
              color: isDark ? "#bbf7d0" : "#14532d",
              fontSize: "14.5px",
              lineHeight: "1.6",
            }}
          >
            <strong>Request Received!</strong>
            <div style={{ marginTop: "6px" }}>{successMessage}</div>
            <button
              type="button"
              onClick={() => setSuccessMessage("")}
              style={{
                marginTop: "12px",
                background: "#14532d",
                color: "#fff",
                border: "none",
                borderRadius: "8px",
                padding: "8px 14px",
                fontSize: "12.5px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              Send another inquiry
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ marginTop: "16px", display: "grid", gap: "14px" }}>
            {error && (
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: "10px",
                  background: isDark ? "rgba(185, 28, 28, 0.22)" : "#fef2f2",
                  border: "1px solid rgba(252, 165, 165, 0.5)",
                  color: isDark ? "#fca5a5" : "#991b1b",
                  fontSize: "13px",
                }}
              >
                {error}
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
              <div>
                <label style={labelStyle} htmlFor="partner-name">{t("auth.fullName")}</label>
                <input
                  id="partner-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jane Doe"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle} htmlFor="partner-company">{t("auth.storeName")}</label>
                <input
                  id="partner-company"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Your Boutique or Brand"
                  style={inputStyle}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
              <div>
                <label style={labelStyle} htmlFor="partner-email">{t("auth.email")}</label>
                <input
                  id="partner-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@yourstore.com"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle} htmlFor="partner-phone">{t("auth.phone")}</label>
                <input
                  id="partner-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 / +44 / +212 ..."
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle} htmlFor="partner-type">{t("contact.subject")}</label>
              <select
                id="partner-type"
                value={requestType}
                onChange={(e) => setRequestType(e.target.value)}
                style={inputStyle}
              >
                {REQUEST_TYPES.map((rt) => (
                  <option key={rt} value={rt}>{rt}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle} htmlFor="partner-message">{t("contact.message")} *</label>
              <textarea
                id="partner-message"
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share your store URL, product categories of interest, or let us know if you need the CSV feed or a custom logo quote..."
                style={inputStyle}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{
                justifySelf: "start",
                padding: "12px 26px",
                borderRadius: "999px",
                border: isDark ? "1px solid rgba(214, 184, 156, 0.32)" : "none",
                background: "#3b2314",
                color: "#f8f3ed",
                fontSize: "14px",
                fontWeight: "600",
                cursor: submitting ? "wait" : "pointer",
                opacity: submitting ? 0.7 : 1,
              }}
            >
              {submitting ? t("cart.processing") : t("contact.send")}
            </button>
          </form>
        )}
      </PolicySection>
    </PolicyLayout>
  );
}

