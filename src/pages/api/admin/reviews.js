// src/pages/api/admin/reviews.js
// Admin-only CRUD & moderation API for customer reviews.
import crypto from "crypto";
import { authenticateRequest } from "@/lib/adminAuth";
import {
  clampStar,
  computeOverallRating,
  computeReviewStats,
  getReviewsLive,
  saveReviewsLive,
} from "@/lib/reviewsStore";

function sanitizeImageUrl(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  if (s.startsWith("/") && !s.startsWith("//")) return s.slice(0, 500);
  if (s.startsWith("https://") || s.startsWith("http://")) return s.slice(0, 500);
  return "";
}

const VALID_STATUSES = ["approved", "pending", "rejected"];

export default async function handler(req, res) {
  const decoded = authenticateRequest(req);
  if (!decoded) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  res.setHeader("Cache-Control", "no-store, max-age=0");

  try {
    const { reviews, sha } = await getReviewsLive();

    if (req.method === "GET") {
      const sorted = [...reviews].sort(
        (a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)
      );
      return res.status(200).json({
        success: true,
        reviews: sorted,
        summary: computeReviewStats(sorted),
      });
    }

    if (req.method === "POST") {
      const b = req.body || {};
      const name = String(b.name || "").trim().slice(0, 80);
      const comment = String(b.comment || "").trim().slice(0, 1500);
      if (!name || !comment) {
        return res.status(400).json({ error: "Reviewer name and comment are required." });
      }
      const communication = clampStar(b.communication, 5);
      const shipping = clampStar(b.shipping, 5);
      const quality = clampStar(b.quality, 5);
      const overall = computeOverallRating(communication, shipping, quality);

      const newReview = {
        id: `rev_${crypto.randomBytes(5).toString("hex")}`,
        name,
        email: String(b.email || "").trim().toLowerCase().slice(0, 140),
        location: String(b.location || "").trim().slice(0, 60),
        communication,
        shipping,
        quality,
        overall,
        comment,
        productId: String(b.productId || "").trim().slice(0, 100),
        productTitle: String(b.productTitle || "").trim().slice(0, 180),
        productImage: sanitizeImageUrl(b.productImage),
        verified: b.verified !== undefined ? Boolean(b.verified) : true,
        status: VALID_STATUSES.includes(b.status) ? b.status : "approved",
        adminReply: String(b.adminReply || "").trim().slice(0, 1000),
        createdAt: b.createdAt && !Number.isNaN(Date.parse(b.createdAt))
          ? new Date(b.createdAt).toISOString()
          : new Date().toISOString(),
      };

      reviews.unshift(newReview);
      await saveReviewsLive(reviews, `Admin add review ${newReview.id} [skip ci]`, sha);
      return res.status(201).json({
        success: true,
        review: newReview,
        summary: computeReviewStats(reviews),
      });
    }

    if (req.method === "PUT") {
      const b = req.body || {};
      const id = String(b.id || "").trim();
      const idx = reviews.findIndex((r) => r.id === id);
      if (idx === -1) return res.status(404).json({ error: "Review not found." });

      const cur = reviews[idx];
      const communication = b.communication !== undefined ? clampStar(b.communication) : clampStar(cur.communication);
      const shipping = b.shipping !== undefined ? clampStar(b.shipping) : clampStar(cur.shipping);
      const quality = b.quality !== undefined ? clampStar(b.quality) : clampStar(cur.quality);

      const updated = {
        ...cur,
        name: b.name !== undefined ? String(b.name).trim().slice(0, 80) : cur.name,
        email: b.email !== undefined ? String(b.email).trim().toLowerCase().slice(0, 140) : (cur.email || ""),
        location: b.location !== undefined ? String(b.location).trim().slice(0, 60) : (cur.location || ""),
        communication,
        shipping,
        quality,
        overall: computeOverallRating(communication, shipping, quality),
        comment: b.comment !== undefined ? String(b.comment).trim().slice(0, 1500) : cur.comment,
        productId: b.productId !== undefined ? String(b.productId).trim().slice(0, 100) : (cur.productId || ""),
        productTitle: b.productTitle !== undefined ? String(b.productTitle).trim().slice(0, 180) : (cur.productTitle || ""),
        productImage: b.productImage !== undefined ? sanitizeImageUrl(b.productImage) : (cur.productImage || ""),
        verified: b.verified !== undefined ? Boolean(b.verified) : Boolean(cur.verified),
        status: VALID_STATUSES.includes(b.status) ? b.status : cur.status,
        adminReply: b.adminReply !== undefined ? String(b.adminReply).trim().slice(0, 1000) : (cur.adminReply || ""),
      };

      reviews[idx] = updated;
      await saveReviewsLive(reviews, `Admin update review ${id} [skip ci]`, sha);
      return res.status(200).json({
        success: true,
        review: updated,
        summary: computeReviewStats(reviews),
      });
    }

    if (req.method === "PATCH") {
      const { id, action } = req.body || {};
      const statusMap = { approve: "approved", reject: "rejected", pending: "pending" };
      if (!id || !statusMap[action]) {
        return res.status(400).json({ error: "Review id and valid action (approve/reject/pending) required." });
      }
      const idx = reviews.findIndex((r) => r.id === id);
      if (idx === -1) return res.status(404).json({ error: "Review not found." });

      reviews[idx] = { ...reviews[idx], status: statusMap[action] };
      await saveReviewsLive(reviews, `Moderate review ${id} -> ${statusMap[action]} [skip ci]`, sha);
      return res.status(200).json({
        success: true,
        review: reviews[idx],
        summary: computeReviewStats(reviews),
      });
    }

    if (req.method === "DELETE") {
      const id = String(req.query.id || req.body?.id || "").trim();
      const idx = reviews.findIndex((r) => r.id === id);
      if (idx === -1) return res.status(404).json({ error: "Review not found." });

      const [removed] = reviews.splice(idx, 1);
      await saveReviewsLive(reviews, `Delete review ${id} [skip ci]`, sha);
      return res.status(200).json({
        success: true,
        deleted: removed.id,
        summary: computeReviewStats(reviews),
      });
    }

    res.setHeader("Allow", ["GET", "POST", "PUT", "PATCH", "DELETE"]);
    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error("Admin reviews API error:", err);
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
}
