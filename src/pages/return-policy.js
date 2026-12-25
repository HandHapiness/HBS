import PolicyLayout, { PolicySection } from "@/components/PolicyLayout";
import { useStorefront } from "@/context/StorefrontContext";

export default function ReturnPolicyPage() {
  const { brandNameCompact } = useStorefront();
  return (
    <PolicyLayout
      title="Return & Refund Policy"
      subtitle={`Transparent return, refund, and damaged-item procedures for orders placed directly on ${brandNameCompact}.`}
      lastUpdated="December 23, 2026"
    >
      <PolicySection heading="1. Return Window &amp; Eligibility">
        <p>
          For eligible unused items ordered directly on <strong>{brandNameCompact}</strong>, you may request a return
          by contacting our support team within <strong>14 days of delivery</strong> (or within 30 days for approved
          retail opening orders where stated on your invoice):
        </p>
        <ul>
          <li>
            <strong>How to Request a Return:</strong> Email{" "}
            <a href="mailto:contact@handmadebestseller.com" style={{ color: "#3b2314" }}>
              contact@handmadebestseller.com
            </a>{" "}
            with your order number, item details, and reason for return before shipping anything back so we can issue
            return instructions.
          </li>
          <li>
            <strong>Return Shipping Costs:</strong> Return postage for non-defective returns is the responsibility of
            the buyer unless otherwise approved in writing by our team.
          </li>
          <li>
            <strong>Initial Shipping Non-Refundable:</strong> Original outbound shipping costs paid to deliver the
            order are non-refundable once the order has dispatched.
          </li>
          <li>
            <strong>Wholesale Bulk Reorders:</strong> Custom-quantity wholesale orders and subsequent reorders are
            generally <strong>non-returnable</strong> except for damaged or defective items reported on arrival.
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="2. Refunds &amp; Processing">
        <ul>
          <li>
            <strong>Inspection:</strong> Once your returned parcel arrives and is inspected in our receiving
            warehouse, we confirm approval by email.
          </li>
          <li>
            <strong>Original Payment Method:</strong> Approved refunds are issued back to your original payment
            method (Stripe card or PayPal) within 5–10 business days, depending on your bank or card issuer.
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="3. Non-Returnable Items">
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
          boxes to prevent damage in transit. If returned items arrive missing or in unsellable condition due to
          improper packaging, {brandNameCompact} reserves the right to deduct the affected item value or decline the
          refund.
        </p>
      </PolicySection>

      <PolicySection heading="5. Damaged, Defective, or Missing Items">
        <p>
          We inspect every piece before it leaves our Marrakech workshop. If your order arrives with damaged,
          defective, or missing items, please contact{" "}
          <a href="mailto:contact@handmadebestseller.com" style={{ color: "#3b2314" }}>
            contact@handmadebestseller.com
          </a>{" "}
          within <strong>14 days of delivery</strong> (or submit a report inside your Account&rsquo;s{" "}
          <strong>Report an Issue</strong> tab) with clear photos and item counts so our team can arrange a{" "}
          <strong>refund</strong> or a <strong>replacement</strong> promptly.
        </p>
      </PolicySection>

      <PolicySection heading="6. Authentic Handmade Variations">
        <p>
          All {brandNameCompact} products are 100% handmade in Morocco from natural leather, palm leaf, straw, and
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
          or message us on Instagram{" "}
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
