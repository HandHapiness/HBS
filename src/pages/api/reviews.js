// src/pages/api/reviews.js
// Public customer reviews endpoint: GET approved masked reviews + summary, POST new pending review.
import crypto from "crypto";
import {
  VISIBLE_REVIEWS_LIMIT,
  clampStar,
  computeOverallRating,
  computeReviewStats,
  getReviewsLive,
  sanitizeReviewForPublic,
  saveReviewsLive,
} from "@/lib/reviewsStore";
import { authenticateCustomer, getOrders } from "@/lib/customerAuth";
import { notifyAdmins } from "@/lib/notifications";

function sanitizeImageUrl(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  if (s.startsWith("/") && !s.startsWith("//")) return s.slice(0, 500);
  if (s.startsWith("https://") || s.startsWith("http://")) return s.slice(0, 500);
  return "";
}

function getDeliveredOrdersForCustomer(orders, customer) {
  if (!Array.isArray(orders) || !customer) return [];
  const cid = String(customer.id || "").trim();
  const cemail = String(customer.email || "").trim().toLowerCase();
  return orders
    .filter((o) => {
      if (!o) return false;
      const status = String(o.status || "").trim().toLowerCase();
      if (status !== "delivered") return false;
      const oid = String(o.customerId || "").trim();
      const oemail = String(o.customerEmail || "").trim().toLowerCase();
      return (cid && oid === cid) || (cemail && oemail === cemail);
    })
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    try {
      res.setHeader("Cache-Control", "no-store, max-age=0");

      if (req.query.eligibility === "1") {
        const customer = await authenticateCustomer(req);
        if (!customer) {
          return res.status(200).json({
            success: true,
            authenticated: false,
            eligible: false,
            deliveredOrders: [],
            reason: "Please sign in to verify your delivered order before submitting a review.",
          });
        }
        const orders = await getOrders();
        const delivered = getDeliveredOrdersForCustomer(orders, customer);
        return res.status(200).json({
          success: true,
          authenticated: true,
          eligible: delivered.length > 0,
          deliveredOrders: delivered.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber || o.id,
            status: o.status,
            createdAt: o.createdAt,
            items: Array.isArray(o.items)
              ? o.items.map((it) => ({
                  title: it.title || "",
                  sku: it.sku || "",
                  image_url: it.image_url || "",
                }))
              : [],
          })),
          reason:
            delivered.length > 0
              ? ""
              : "You don't have a recent delivered order eligible for review yet. Reviews open once your order status is marked Delivered.",
        });
      }

      const { reviews } = await getReviewsLive();
      const summary = computeReviewStats(reviews);

      if (req.query.summary === "1") {
        return res.status(200).json({ success: true, summary });
      }

      const publicReviews = reviews
        .filter((r) => r && r.status === "approved")
        .sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0))
        .slice(0, VISIBLE_REVIEWS_LIMIT)
        .map(sanitizeReviewForPublic)
        .filter(Boolean);

      return res.status(200).json({ success: true, summary, reviews: publicReviews });
    } catch (err) {
      console.error("GET /api/reviews error:", err);
      return res.status(500).json({ error: "Failed to load reviews" });
    }
  }

  if (req.method === "POST") {
    try {
      const customer = await authenticateCustomer(req);
      if (!customer) {
        return res.status(401).json({
          error: "Please sign in with the account used for your delivered order to submit a review.",
        });
      }

      const orders = await getOrders();
      const delivered = getDeliveredOrdersForCustomer(orders, customer);
      if (delivered.length === 0) {
        return res.status(403).json({
          error:
            "You don't have a recent delivered order eligible for review yet. Only verified buyers whose order status is Delivered can post a review.",
        });
      }

      const body = req.body || {};
      const matchedOrder =
        delivered.find((o) => o.id === body.orderId || o.orderNumber === body.orderNumber) ||
        delivered[0];
      const name = String(body.name || customer.name || "").trim().slice(0, 80);
      const email = String(customer.email || "").trim().toLowerCase().slice(0, 140);
      const location = String(body.location || "").trim().slice(0, 60);
      const comment = String(body.comment || "").trim().slice(0, 1500);

      if (name.length < 2) {
        return res.status(400).json({ error: "Please enter your name (at least 2 characters)." });
      }
      if (comment.length < 10) {
        return res.status(400).json({ error: "Please write a short review (at least 10 characters)." });
      }

      const communication = clampStar(body.communication, 5);
      const shipping = clampStar(body.shipping, 5);
      const quality = clampStar(body.quality, 5);
      const overall = computeOverallRating(communication, shipping, quality);

      const newReview = {
        id: `rev_${crypto.randomBytes(5).toString("hex")}`,
        customerId: String(customer.id || ""),
        orderId: String(matchedOrder.id || ""),
        orderNumber: String(matchedOrder.orderNumber || matchedOrder.id || ""),
        name,
        email,
        location,
        communication,
        shipping,
        quality,
        overall,
        comment,
        productId: String(body.productId || "").trim().slice(0, 100),
        productTitle: String(body.productTitle || matchedOrder.items?.[0]?.title || "").trim().slice(0, 180),
        productImage: sanitizeImageUrl(body.productImage || matchedOrder.items?.[0]?.image_url || ""),
        verified: true,
        status: "pending",
        adminReply: "",
        createdAt: new Date().toISOString(),
      };

      const { reviews, sha } = await getReviewsLive();
      reviews.unshift(newReview);
      await saveReviewsLive(reviews, `New verified pending review from ${name.slice(0, 20)} [skip ci]`, sha);

      notifyAdmins({
        subject: `New Verified Review Pending Approval (${overall}★) — HandmadeBestSeller`,
        text: `New verified customer review submitted!\nOrder: ${newReview.orderNumber} (Delivered)\nOverall: ${overall}★ (Comm: ${communication}★, Shipping: ${shipping}★, Quality: ${quality}★)\nFrom: ${name}${location ? ` (${location})` : ""}\nProduct: ${newReview.productTitle || "General Store"}\n\n${comment}\n\nApprove or reject it in /admin/reviews.`,
      }).catch((e) => console.error("Review admin notify error:", e?.message));

      return res.status(201).json({
        success: true,
        message: "Thank you! Your verified review has been received and will appear once approved by our team.",
      });
    } catch (err) {
      console.error("POST /api/reviews error:", err);
      return res.status(500).json({ error: "Could not submit your review. Please try again." });
    }
  }

  res.setHeader("Allow", ["GET", "POST"]);
  return res.status(405).json({ error: "Method not allowed" });
}
