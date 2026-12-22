import PolicyLayout, { PolicySection } from "@/components/PolicyLayout";

export default function ReturnPolicyPage() {
  return (
    <PolicyLayout
      title="Return & Refund Policy"
      subtitle="Transparent return, refund, and damaged-item procedures for HandmadeBestSeller, aligned with Faire wholesale standards."
      lastUpdated="December 18, 2026"
    >
      <PolicySection heading="1. Opening Order Free Returns (Faire Wholesale — 60-Day Window)">
        <p>
          For wholesale orders placed with <strong>HandmadeBestSeller</strong> through{" "}
          <strong>Faire</strong>, Faire provides <strong>free returns on your opening (first) order</strong> with
          our brand:
        </p>
        <ul>
          <li>
            <strong>60-Day Return Window:</strong> Retailers generally have up to <strong>60 days</strong> from the
            order date to submit a return for eligible items inside their Faire portal. Exact eligibility and
            deadlines always appear in your Faire order details.
          </li>
          <li>
            <strong>Free Return Shipping:</strong> For eligible opening order returns, Faire supplies a trackable
            return shipping label and covers the cost of shipping items back to the Faire processing facility.
          </li>
          <li>
            <strong>Initial Shipping Non-Refundable:</strong> Original outbound shipping costs paid to deliver the
            order to your store are non-refundable.
          </li>
          <li>
            <strong>Reorders:</strong> Subsequent reorders after your opening order are generally{" "}
            <strong>not eligible</strong> for return through Faire.
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="2. Refunds &amp; Net 60 Billing">
        <ul>
          <li>
            <strong>Unpaid Net 60 Invoices:</strong> If your opening order was placed with Net 60 terms and the
            invoice has not yet been paid, you will not be charged for eligible returned items once processed.
          </li>
          <li>
            <strong>Paid Orders / Payment on Shipment:</strong> If your order has already been paid, refunds are
            issued back to your original payment method once the return is received and inspected.
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="3. Non-Returnable Items (Faire Policy)">
        <p>The following items are not eligible for return:</p>
        <ul>
          <li>Customized or personalized products (e.g., custom monograms, sizing, or custom colors).</li>
          <li>Testers, display samples, and individual pieces separated from a bundled set.</li>
          <li>Final sale, seasonal, or clearance items.</li>
          <li>Used, worn, altered, or customer-damaged goods.</li>
        </ul>
      </PolicySection>

      <PolicySection heading="4. Packaging &amp; Condition of Returns">
        <p>
          Returned items must be unused, unwashed, in original resalable condition, and carefully packed in sturdy
          boxes to prevent damage in transit. Per Faire policy, if returned items arrive missing or in unsellable
          condition due to improper packaging, Faire reserves the right to charge for those items.
        </p>
      </PolicySection>

      <PolicySection heading="5. Damaged, Defective, or Missing Items">
        <p>
          We inspect every piece before it leaves our Marrakech workshop. If your order arrives with damaged,
          defective, or missing items:
        </p>
        <ul>
          <li>
            <strong>Faire Wholesale Orders:</strong> Please report the issue directly in your Faire account portal
            with clear photos and item counts. Depending on availability and Faire policy, you may choose between a{" "}
            <strong>refund</strong> or a <strong>replacement</strong>. (Brands have a review window—typically 10–12
            days—to verify packing records and respond to claims.)
          </li>
          <li>
            <strong>Direct Website Orders:</strong> Email{" "}
            <a href="mailto:contact@handmadebestseller.com" style={{ color: "#3b2314" }}>
              contact@handmadebestseller.com
            </a>{" "}
            within <strong>14 days of delivery</strong> with your order details and photos so our team can arrange a
            replacement or refund promptly.
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="6. Authentic Handmade Variations">
        <p>
          All HandmadeBestSeller products are 100% handmade in Morocco from natural leather, palm leaf, straw, and
          reed. Minor variations in weave, stitching, color tone, or exact dimensions are natural hallmarks of
          authentic small-batch craftsmanship and are not considered defects.
        </p>
      </PolicySection>

      <PolicySection heading="7. Questions &amp; Support">
        <p>
          Need help with a return, replacement, or order inquiry? Please reach out at{" "}
          <a href="mailto:contact@handmadebestseller.com" style={{ color: "#3b2314" }}>
            contact@handmadebestseller.com
          </a>{" "}
          or via Faire messages / Instagram{" "}
          <a
            href="https://instagram.com/handmadebestseller"
            target="_blank"
            rel="noreferrer"
            style={{ color: "#3b2314" }}
          >
            @handmadebestseller
          </a>
          .
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
