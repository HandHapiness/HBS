import Link from "next/link";
import PolicyLayout, { PolicySection } from "@/components/PolicyLayout";

export default function PrivacyPolicyPage() {
  return (
    <PolicyLayout
      title="Privacy Policy"
      subtitle="How HandmadeBestSeller collects, uses, shares, and safeguards personal and business information across our storefront and Faire wholesale orders."
      lastUpdated="December 18, 2026"
    >
      <PolicySection heading="1. Who We Are">
        <p>
          This Privacy Policy describes how <strong>HandmadeBestSeller</strong> (established in 2018, based in the
          United Kingdom, with artisan production workshops in Marrakech, Morocco) handles personal and business
          information when you browse our website, contact us, place a direct order, or purchase wholesale through{" "}
          <strong>Faire</strong>.
        </p>
        <p>
          Privacy contact:{" "}
          <a href="mailto:contact@handmadebestseller.com" style={{ color: "#3b2314" }}>
            contact@handmadebestseller.com
          </a>
        </p>
      </PolicySection>

      <PolicySection heading="2. Information We Collect">
        <ul>
          <li>
            <strong>Contact &amp; Identity Data:</strong> Name, email address, phone number, and business or store
            name provided through our contact form, checkout, or Faire wholesale profile.
          </li>
          <li>
            <strong>Order &amp; Fulfillment Data:</strong> Shipping and billing addresses, ordered items, SKU and
            customization requests, and communication history required to craft and deliver your order from Morocco.
          </li>
          <li>
            <strong>Payment Information:</strong> Direct payments are processed securely by <strong>Stripe</strong>;
            wholesale payments and Net 60 terms are processed by <strong>Faire</strong>. HandmadeBestSeller does not
            store raw credit card numbers on our servers.
          </li>
          <li>
            <strong>Wholesale Verification Data (via Faire):</strong> As part of Faire&rsquo;s platform terms, Faire
            may collect business identity, store profiles, tax IDs, and payout details to verify legitimate brands
            and retailers and prevent fraud.
          </li>
          <li>
            <strong>Technical &amp; Usage Data:</strong> Standard browser information, device type, IP address, and
            essential cookies/local storage used to keep the website functioning securely.
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="3. How We Use Your Information">
        <ul>
          <li>To process, craft, package, and ship orders from Morocco to the USA, UK, Europe, and worldwide.</li>
          <li>To respond to customer inquiries, wholesale requests, custom orders, and support messages.</li>
          <li>To manage returns, refunds, replacements, and damaged/missing item claims.</li>
          <li>To verify business legitimacy, prevent fraud, and comply with tax, customs, and legal obligations.</li>
          <li>To improve our catalog, product discovery, and overall website experience.</li>
          <li>
            To send order updates and—only where permitted or opted in—occasional brand announcements (you may opt
            out at any time).
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="4. How Information Is Shared">
        <p>We never sell your personal data. We share information only with trusted parties needed to operate:</p>
        <ul>
          <li>
            <strong>Faire Wholesale Marketplace:</strong> When you order through Faire, Faire shares necessary
            shipping and contact details with HandmadeBestSeller strictly to fulfill your order. Certain business
            profile elements (store name, location, reviews, and public interactions) are governed by{" "}
            <a
              href="https://www.faire.com/privacy"
              target="_blank"
              rel="noreferrer"
              style={{ color: "#3b2314" }}
            >
              Faire&rsquo;s Privacy Policy
            </a>
            .
          </li>
          <li>
            <strong>Payment Processors:</strong> Stripe (for direct website checkout) and Faire (for wholesale
            billing and payouts).
          </li>
          <li>
            <strong>Shipping &amp; Logistics Carriers:</strong> International couriers such as FedEx and DHL receive
            delivery contact and address details needed for transit and customs clearance.
          </li>
          <li>
            <strong>Messaging &amp; Support Tools:</strong> Messages sent through our contact form are delivered to
            our team so we can reply promptly.
          </li>
          <li>
            <strong>Legal Requirements:</strong> When required by applicable UK, EU, Moroccan, or international law,
            or to protect our legal rights and prevent fraud.
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="5. Data Security &amp; Retention">
        <p>
          We use appropriate administrative, technical, and physical safeguards—including encrypted HTTPS connections,
          password hashing, and restricted admin access—to protect your information. We retain order and business
          records only as long as necessary to fulfill orders, handle returns/warranties, and satisfy accounting or
          tax requirements.
        </p>
      </PolicySection>

      <PolicySection heading="6. Your Privacy Rights (UK GDPR &amp; International)">
        <p>
          Depending on your location (including under the UK GDPR, EU GDPR, and similar privacy laws), you may have
          the right to:
        </p>
        <ul>
          <li>Request access to the personal data we hold about you.</li>
          <li>Request correction of inaccurate or incomplete information.</li>
          <li>Request deletion of your personal data (subject to legal/recordkeeping obligations).</li>
          <li>Object to or restrict certain processing, or opt out of marketing messages at any time.</li>
        </ul>
        <p>
          To exercise any of these rights, email{" "}
          <a href="mailto:contact@handmadebestseller.com" style={{ color: "#3b2314" }}>
            contact@handmadebestseller.com
          </a>
          . For data held inside your Faire account, please also consult your Faire account settings or Faire&rsquo;s
          Privacy Policy.
        </p>
      </PolicySection>

      <PolicySection heading="7. Updates to This Policy">
        <p>
          We may update this Privacy Policy periodically to reflect operational, legal, or marketplace changes. The
          latest revision date is always shown at the top of this page.
        </p>
      </PolicySection>

      <PolicySection heading="8. Product Photography &amp; AI-Assisted Image Optimization">
        <p>
          Product images displayed on HandmadeBestSeller are <strong>real photographs</strong> of our handcrafted
          items that have been carefully optimized with AI-assisted tools—strictly to improve lighting balance,
          texture clarity, and color temperature. We do <strong>not</strong> use AI-generated product photos. Our
          images represent the physical product with <strong>more than 80% accuracy</strong>; subtle differences occur
          naturally between workshop camera lighting and studio-grade optimization, as well as the unique handmade
          character of each piece.
        </p>
        <p>
          Physical items always ship <strong>without our website logo</strong>. For wholesale partnerships, custom
          logo quotes, or clean un-watermarked CSV catalogs, visit our{" "}
          <Link href="/become-a-partner" style={{ color: "#3b2314", fontWeight: "600" }}>
            Become a Partner
          </Link>{" "}
          page.
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
