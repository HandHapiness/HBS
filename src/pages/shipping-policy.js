import PolicyLayout, { PolicySection } from "@/components/PolicyLayout";

export default function ShippingPolicyPage() {
  return (
    <PolicyLayout
      title="Shipping Policy"
      subtitle="How HandmadeBestSeller prepares, packs, and ships authentic Moroccan goods from our workshops in Marrakech to retailers and customers worldwide."
      lastUpdated="December 18, 2026"
    >
      <PolicySection heading="1. Origin &amp; Ethical Fulfillment">
        <p>
          <strong>HandmadeBestSeller</strong> (established in 2018 and based in the United Kingdom) partners directly
          with skilled artisans in <strong>Marrakech, Morocco</strong>. Every summer straw bag, leather babouche,
          sandal, and woven basket is handcrafted in small batches using eco-friendly and organic materials to
          minimize waste.
        </p>
        <p>
          All orders <strong>ship directly from Morocco</strong> to the United States, the United Kingdom, Europe,
          and destinations worldwide.
        </p>
      </PolicySection>

      <PolicySection heading="2. Processing &amp; Fulfillment Time">
        <ul>
          <li>
            <strong>Standard Fulfillment Time:</strong> <strong>1–3 business days</strong> from order confirmation
            for in-stock items.
          </li>
          <li>
            <strong>Custom / Personalized Orders:</strong> Made-to-order colors, custom sizing, or personalized
            embroidery may require additional crafting time. Any extended lead time is confirmed prior to dispatch.
          </li>
          <li>
            Orders are prepared on business days (Monday–Friday, excluding Moroccan and international public holidays).
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="3. Wholesale Minimums (Faire)">
        <p>For retail partners ordering through our Faire wholesale storefront:</p>
        <ul>
          <li>
            <strong>Opening Order Minimum:</strong> US$68.15 (approx. £53.27).
          </li>
          <li>
            <strong>Reorder Minimum:</strong> US$68.15.
          </li>
        </ul>
        <p>
          Order eligibility, estimated delivery windows, and live shipping quotes are shown directly at checkout
          inside your Faire portal (for example, typical estimated arrival windows are displayed before payment).
        </p>
      </PolicySection>

      <PolicySection heading="4. Shipping Methods, Costs &amp; Tracking">
        <ul>
          <li>
            We work with reliable international logistics partners (including <strong>FedEx</strong> and{" "}
            <strong>DHL</strong>) to deliver straight from our Marrakech workshops to your door.
          </li>
          <li>
            <strong>Shipping Costs:</strong> Standard shipping fees are paid by the buyer at checkout. Consistent
            with Faire wholesale policy, <strong>initial shipping costs are non-refundable</strong> once an order
            has shipped, even if eligible items are later returned.
          </li>
          <li>
            <strong>Tracking:</strong> Once your parcel is handed to the carrier, a tracking number is provided via
            Faire or your order confirmation email so you can follow delivery status end-to-end.
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="5. International Customs, Duties &amp; Taxes">
        <p>
          Because shipments dispatch from Morocco, cross-border orders to the USA, UK, EU, or other regions may be
          subject to local import duties, VAT, or customs clearance fees depending on your country&rsquo;s
          regulations. Any applicable customs charges are the responsibility of the recipient unless explicitly
          stated as included at checkout.
        </p>
      </PolicySection>

      <PolicySection heading="6. Sustainable Packaging &amp; Shipping Issues">
        <p>
          We pack every order carefully using protective, eco-conscious materials to safeguard handmade leather and
          woven items during international transit.
        </p>
        <p>
          If your shipment is delayed, appears lost in transit, or arrives damaged or missing items:
        </p>
        <ul>
          <li>
            <strong>Faire Wholesale Orders:</strong> Please report missing or damaged items directly in your Faire
            account portal so Faire can process your claim promptly.
          </li>
          <li>
            <strong>Direct Website Orders:</strong> Contact us at{" "}
            <a href="mailto:contact@handmadebestseller.com" style={{ color: "#3b2314" }}>
              contact@handmadebestseller.com
            </a>{" "}
            with your order number and photos of the package/items so we can resolve the issue quickly.
          </li>
        </ul>
      </PolicySection>

      <PolicySection heading="7. Contact Us">
        <p>
          For shipping questions, bulk freight requests, or custom order timelines, reach us at{" "}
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
