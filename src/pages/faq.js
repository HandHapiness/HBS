// src/pages/faq.js
import Head from "next/head";
import Link from "next/link";
import { useMemo, useState } from "react";
import PolicyLayout from "@/components/PolicyLayout";
import { useStorefront } from "@/context/StorefrontContext";

const FAQ_ITEMS = [
  {
    category: "About & Quality",
    q: "Who is HandmadeBestSeller and where are your products made?",
    a: "Established in 2018 and based in the United Kingdom, HandmadeBestSeller partners directly with skilled artisans in Marrakech, Morocco — and we are featured on Etsy. Every leather sandal, babouche slipper, woven straw tote bag, palm leaf basket, and seagrass tray is handcrafted in small batches using eco-friendly, natural materials.",
  },
  {
    category: "About & Quality",
    q: "Are your leather sandals, babouches, and straw bags genuinely handmade?",
    a: "Yes — 100% handmade by Moroccan artisans. Because each piece is woven, cut, stitched, or embroidered by hand from natural leather, palm leaf, straw, and seagrass, minor variations in weave, stitching, tone, or exact dimensions are natural hallmarks of authentic craftsmanship.",
  },
  {
    category: "Photos & Branding",
    q: "Are your product photos real or AI-generated?",
    a: "Every product photo on our website is a real photograph of the physical item — never AI-generated. We use AI-assisted optimization strictly to improve lighting balance, natural texture clarity, and color temperature. Images match the physical item by more than 80%.",
  },
  {
    category: "Photos & Branding",
    q: "Why aren’t the product photos 100% identical to the physical item?",
    a: "Raw workshop camera photos cannot match crisp studio lighting, and natural materials like leather, straw, and raffia vary subtly from batch to batch. Every handmade piece keeps the same design, shape, and materials shown, with organic artisanal charm.",
  },
  {
    category: "Photos & Branding",
    q: "Will my order arrive with the HandmadeBestSeller website logo on it?",
    a: "No. All physical products ship clean and unbranded — with zero website logo or watermark — making them ready for personal gifting or direct display inside your own boutique.",
  },
  {
    category: "Photos & Branding",
    q: "Can you add my own brand logo (private label / custom embossing)?",
    a: "Yes! We offer custom/private-label logo embossing or stamping on eligible products for an additional fee. Pricing depends on your logo’s shape, size, and material requirements. Send your logo via our Become a Partner page for a tailored quote.",
  },
  {
    category: "Shipping & Delivery",
    q: "Where do you ship from and do you deliver worldwide?",
    a: "All orders dispatch directly from our Marrakech, Morocco workshops to the United States, United Kingdom, Europe, Canada, Australia, and destinations worldwide via trusted carriers including DHL and FedEx.",
  },
  {
    category: "Shipping & Delivery",
    q: "How fast do you process and ship orders (Fulfillment vs. Handling Time)?",
    a: "Fulfillment time for in-stock items is 1–3 business days (Monday–Friday, excluding Moroccan and international public holidays). Handling time is 3–5 business days for orders up to 20 units depending on quantity. For wholesale orders over 20 units, handling time extends to 10–15 business days so our Marrakech artisans can craft, finish, and quality-check every piece properly.",
  },
  {
    category: "Shipping & Delivery",
    q: "Why are your shipping ratings slightly lower than product quality and communication?",
    a: "Our product quality and communication consistently earn 5.0/5 stars. The slightly lower shipping average (4.4/5) comes solely from wholesale orders over 20 units where buyers missed reading our 10–15 business day handling time in the Shipping Policy prior to ordering. Every bulk order is handmade to high quality and shipped with full tracking, which is why we display handling times clearly at checkout and require policy confirmation before payment.",
  },
  {
    category: "Shipping & Delivery",
    q: "Will I receive a tracking number?",
    a: "Yes. As soon as your parcel is handed to DHL or FedEx, we add the tracking number to your order so you can follow delivery end-to-end. You will also receive an automatic email notification whenever your order status or tracking number updates.",
  },
  {
    category: "Shipping & Delivery",
    q: "Are customs duties, VAT, or import taxes included?",
    a: "Because parcels ship internationally from Morocco, destination countries (US, UK, EU, etc.) may charge local import duties, VAT, or customs clearance fees depending on your local regulations. These charges are paid by the recipient unless explicitly included at checkout.",
  },
  {
    category: "Products & Sizing",
    q: "What sizes and dimensions are available for bags and footwear?",
    a: "Many bags (like our woven leather duffle) come in multiple sizes, and mini totes such as the Daisy MOM Straw Tote measure approx. 25 × 15 × 11 cm. Always check the product description and size selector before clicking Buy It Now. If a product has size or color variations, you will be prompted to select one before checkout.",
  },
  {
    category: "Products & Sizing",
    q: "Can I request custom colors, embroidery names, or special sizes?",
    a: "Yes! On eligible products you will see a personalization/custom note field right next to the variation selector. Note that custom or personalized orders are made to order and are non-returnable.",
  },
  {
    category: "Products & Sizing",
    q: "What materials are used in your baskets, serving trays, and tassels?",
    a: "We craft our bags and baskets from natural palm leaf, woven straw, and durable seagrass with braided or genuine leather handles, accented on select lines with pink wool embroidery, sequins, or silky rayon decorative tassels.",
  },
  {
    category: "Wholesale & Partners",
    q: "Is there a minimum order? How does your 50% off wholesale program work?",
    a: "Regular retail buyers have NO minimum order — you can purchase a single unit (1 item) at the regular market price shown on the product card. To unlock our 50% off direct wholesale discount on this website, the minimum order is $100 calculated at wholesale price.",
  },
  {
    category: "Wholesale & Partners",
    q: "Do you offer a CSV product feed with clean images for retailers?",
    a: "Yes! Retail partners can request a ready-to-import CSV catalog file containing product titles, SKUs, descriptions, retail & wholesale prices, and direct links to clean, un-watermarked main and gallery images via our Become a Partner page.",
  },
  {
    category: "Wholesale & Partners",
    q: "How do returns and refunds work on HandmadeBestSeller?",
    a: "Unused, eligible items ordered directly on this website may be requested for return within 14 days of delivery by emailing contact@handmadebestseller.com with your order number. Original outbound shipping fees are non-refundable, and customized or bulk wholesale reorders are non-returnable unless damaged or defective on arrival.",
  },
  {
    category: "Payments & Security",
    q: "Which payment methods do you accept?",
    a: "We accept secure card payments via Stripe (plus Apple Pay / Google Pay where available) and PayPal when enabled. Before redirecting to checkout, we collect your name, email, phone number, and shipping address to keep delivery accurate.",
  },
  {
    category: "Payments & Security",
    q: "Are my card details stored on HandmadeBestSeller servers?",
    a: "Never. Full credit/debit card numbers and CVV codes never touch our servers. Even when you link a card inside your Account → Payment Methods tab, it is securely vaulted directly by Stripe and only the brand and last 4 digits are displayed.",
  },
  {
    category: "Returns & Support",
    q: "What if my order arrives damaged, defective, or missing an item?",
    a: "Email contact@handmadebestseller.com within 14 days of delivery with your order number, photos, and item counts, or submit a request inside the Report an Issue tab in your Account so we can arrange a refund or replacement promptly.",
  },
  {
    category: "Care & Maintenance",
    q: "How should I care for handmade Moroccan leather and straw pieces?",
    a: "Keep straw, raffia, and seagrass items dry and wipe gently with a soft dry or lightly damp cloth; store stuffed lightly with tissue paper to hold their shape. For leather sandals, babouches, and duffles, condition occasionally with neutral leather balm and avoid soaking in water. A mild natural leather or straw scent is normal and fades quickly in fresh air.",
  },
  {
    category: "Returns & Support",
    q: "Who can submit a customer review on HandmadeBestSeller?",
    a: "To keep all 180+ reviews authentic, only signed-in buyers with an order marked Delivered in our system can submit a new review. If you have not yet received a delivered order, the review form stays locked until delivery is confirmed. For fast browsing, the Reviews page shows the latest 30 reviews while older reviews are archived.",
  },
  {
    category: "Payments & Security",
    q: "Why do I need to check a policy confirmation box before checkout?",
    a: "Before proceeding to Stripe or PayPal, every buyer must confirm they have read and accept our Shipping Policy and Return Policy — including the 3–5 business day standard handling time and 10–15 business day handling time on wholesale orders over 20 units — so there are zero surprises after ordering.",
  },
];

const CATEGORIES = [
  "All",
  "About & Quality",
  "Photos & Branding",
  "Shipping & Delivery",
  "Products & Sizing",
  "Wholesale & Partners",
  "Payments & Security",
  "Returns & Support",
  "Care & Maintenance",
];

export default function FaqPage() {
  const { t, isDark, replaceBrand } = useStorefront();
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [openIdx, setOpenIdx] = useState(0);

  const brandedItems = useMemo(
    () =>
      FAQ_ITEMS.map((item) => ({
        ...item,
        q: replaceBrand(item.q),
        a: replaceBrand(item.a),
      })),
    [replaceBrand]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return brandedItems.filter((item) => {
      if (activeCategory !== "All" && item.category !== activeCategory) return false;
      if (!q) return true;
      return item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q);
    });
  }, [brandedItems, activeCategory, search]);

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: brandedItems.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  return (
    <PolicyLayout
      title={t("faq.title")}
      subtitle={t("faq.subtitle")}
      lastUpdated="December 23, 2026"
    >
      <Head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c"),
          }}
        />
      </Head>

      {/* Search + Category filter */}
      <div style={{ marginBottom: "22px", display: "grid", gap: "12px" }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search 20 questions (shipping, wholesale, leather, returns, logo...)"
          style={{
            width: "100%",
            padding: "12px 16px",
            borderRadius: "12px",
            border: isDark ? "1px solid rgba(255,255,255,0.16)" : "1px solid rgba(0,0,0,0.14)",
            background: isDark ? "#1d1d24" : "#fff",
            color: isDark ? "#f5f5f4" : "#1a1a1a",
            fontSize: "14px",
            outline: "none",
            boxSizing: "border-box",
          }}
        />
        <div style={{ display: "flex", gap: "7px", flexWrap: "wrap" }}>
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setOpenIdx(0);
                }}
                style={{
                  padding: "6px 13px",
                  borderRadius: "999px",
                  border: active
                    ? "1px solid #3b2314"
                    : isDark
                    ? "1px solid rgba(255,255,255,0.14)"
                    : "1px solid rgba(0,0,0,0.14)",
                  background: active ? "#3b2314" : isDark ? "#1d1d24" : "#fff",
                  color: active ? "#f8f3ed" : isDark ? "#d4d4d8" : "#333",
                  fontSize: "12px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                {cat === "All" ? t("col.all") : cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Accordion List */}
      <div style={{ display: "grid", gap: "10px" }}>
        {filtered.length === 0 ? (
          <div style={{ background: isDark ? "#1b1b22" : "#fff", borderRadius: "14px", padding: "28px", textAlign: "center", color: isDark ? "#a1a1aa" : "#666" }}>
            No questions match your search.
          </div>
        ) : (
          filtered.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={item.q}
                style={{
                  background: isDark ? "#1b1b22" : "#fff",
                  border: isOpen
                    ? isDark
                      ? "1px solid rgba(214,184,156,0.45)"
                      : "1px solid rgba(59,35,20,0.35)"
                    : isDark
                    ? "1px solid rgba(255,255,255,0.08)"
                    : "1px solid rgba(0,0,0,0.08)",
                  borderRadius: "14px",
                  overflow: "hidden",
                  boxShadow: isOpen ? "0 6px 20px rgba(0,0,0,0.08)" : "0 2px 8px rgba(0,0,0,0.02)",
                }}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "16px 20px",
                    background: "transparent",
                    border: "none",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    cursor: "pointer",
                    color: isDark ? "#f5f5f4" : "#1a1a1a",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: "10.5px",
                        fontWeight: "700",
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        color: isDark ? "#d6b89c" : "#8a6c56",
                        marginBottom: "3px",
                      }}
                    >
                      {item.category}
                    </div>
                    <div style={{ fontSize: "15px", fontWeight: "600", lineHeight: "1.4" }}>
                      {item.q}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: "20px",
                      fontWeight: "400",
                      color: isDark ? "#d6b89c" : "#3b2314",
                      flexShrink: 0,
                      width: "24px",
                      textAlign: "center",
                    }}
                  >
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
                {isOpen && (
                  <div
                    style={{
                      padding: "0 20px 18px",
                      fontSize: "14px",
                      lineHeight: "1.7",
                      color: isDark ? "#d4d4d8" : "#444",
                    }}
                  >
                    {item.a}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom CTA */}
      <div
        style={{
          marginTop: "28px",
          background: isDark ? "#1c1a19" : "#faf8f5",
          border: isDark ? "1px solid rgba(214,184,156,0.22)" : "1px solid rgba(59,35,20,0.12)",
          borderRadius: "16px",
          padding: "22px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "16px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <strong style={{ fontSize: "15px", color: isDark ? "#f5f5f4" : "#2c1a0e" }}>Still have a question?</strong>
          <div style={{ fontSize: "13px", color: isDark ? "#a1a1aa" : "#666", marginTop: "3px" }}>
            Read verified customer feedback or reach our partnership &amp; support team directly.
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <Link
            href="/reviews"
            style={{
              padding: "9px 16px",
              borderRadius: "999px",
              background: isDark ? "#23232c" : "#fff",
              border: isDark ? "1px solid rgba(214,184,156,0.28)" : "1px solid rgba(59,35,20,0.22)",
              color: isDark ? "#f5f5f4" : "#2c1a0e",
              fontSize: "13px",
              fontWeight: "600",
              textDecoration: "none",
            }}
          >
            {t("nav.reviews")}
          </Link>
          <Link
            href="/become-a-partner"
            style={{
              padding: "9px 18px",
              borderRadius: "999px",
              background: "#3b2314",
              color: "#f8f3ed",
              fontSize: "13px",
              fontWeight: "600",
              textDecoration: "none",
            }}
          >
            {t("nav.becomePartner")}
          </Link>
        </div>
      </div>
    </PolicyLayout>
  );
}
