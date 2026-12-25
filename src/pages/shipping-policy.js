import PolicyLayout, { PolicySection } from "@/components/PolicyLayout";
import { useStorefront } from "@/context/StorefrontContext";

export default function ShippingPolicyPage() {
  const { brandNameCompact } = useStorefront();
  return (
    <PolicyLayout
      title="Shipping Policy"
      subtitle={`How ${brandNameCompact} prepares, packs, and ships authentic Moroccan goods from our workshops in Marrakech to retailers and customers worldwide.`}
      lastUpdated="December 23, 2026"
    >
      <PolicySection heading="1. Origin &amp; Ethical Fulfillment">
        <p>
          <strong>{brandNameCompact}</strong> (established in 2018 and based in the United Kingdom) partners directly
          with skilled artisans in <strong>Marrakech, Morocco</strong>. Every summer straw bag, leather babouche,
          sandal, and woven basket is handcrafted in small batches using eco-friendly and organic materials to
          minimize waste.
        </p>
        <p>
          All orders <strong>ship directly from Morocco</strong> to the United States, the United Kingdom, Europe,
          and destinations worldwide. We are also featured on <strong>Etsy</strong>.
        </p>
      </PolicySection>

      <PolicySection heading="2. Processing, Fulfillment &amp; Handling Time">
        <ul>
          <li>
            <strong>Fulfillment Time:</strong> <strong>1–3 business days</strong> from order confirmation
            for ready-to-ship in-stock items.
          </li>
          <li>
            <strong>Standard Handling Time (up to 20 units):</strong> <strong>3–5 business days</strong> depending
            on the quantity ordered, allowing our Marrakech artisans to inspect, finish, and carefully pack every item.
          </li>
          <li>
            <strong>Wholesale Bulk Handling Time (over 20 units):</strong> For wholesale orders exceeding{" "}
            <strong>20 units</strong>, handling time extends to <strong>10–15 business days</strong> so every piece is
            crafted and quality-checked to the same handmade standard.
          </li>
          <li>
            <strong>Custom / Personalized Orders:</strong> Made-to-order colors, custom sizing, or personalized
            embroidery may require additional crafting time. Any extended lead time is confirmed prior to dispatch.
          </li>
          <li>
            Orders are prepared on business days (Monday–Friday, excluding Moroccan and international public holidays).
          </li>
        </ul>
        <p>
          <em>Note:</em> Please confirm this handling schedule before completing checkout — some bulk buyers leave lower
          shipping ratings only because the 10–15 business day handling window for orders over 20 units was missed.
        </p>
      </PolicySection>

      <PolicySection heading="3. Retail &amp; Wholesale Minimums">
        <ul>
          <li>
            <strong>Regular Retail Orders (No Minimum):</strong> Individual shoppers can buy as little as{" "}
            <strong>1 unit</strong> at the regular market price shown on the product card — no minimum order required.
          </li>
          <li>
            <strong>Direct Wholesale (50% Off):</strong> To unlock our 50% off wholesale discount directly on this
            website, the minimum order is <strong>$100 at wholesale price</strong> (editable by our team for seasonal
            programs).
          </li>
        </ul>
        <p>
          By checking the policy acceptance box at checkout, you confirm that you have already read and accept both
          our Shipping Policy and Return Policy.
        </p>
      </PolicySection>

      <PolicySection heading="4. Shipping Methods, Costs &amp; Tracking">
        <ul>
          <li>
            We work with reliable international logistics partners (including <strong>FedEx</strong> and{" "}
            <strong>DHL</strong>) to deliver straight from our Marrakech workshops to your door.
          </li>
          <li>
            <strong>Shipping Costs:</strong> Standard shipping fees are paid by the buyer at checkout.{" "}
            <strong>Initial shipping costs are non-refundable</strong> once an order has shipped, even if eligible
            items are later returned.
          </li>
          <li>
            <strong>Tracking:</strong> Once your parcel is handed to the carrier, a tracking number is sent to your
            order confirmation email and posted inside your Account orders page so you can follow delivery status
            end-to-end.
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
          If your shipment is delayed, appears lost in transit, or arrives damaged or missing items, please contact
          us at{" "}
          <a href="mailto:contact@handmadebestseller.com" style={{ color: "#3b2314" }}>
            contact@handmadebestseller.com
          </a>{" "}
          or open a ticket inside your Account orders page with your order number and photos of the package/items so
          we can resolve the issue quickly.
        </p>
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
