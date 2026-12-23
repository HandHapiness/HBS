// src/pages/api/admin/integrations.js
import { authenticateRequest } from "@/lib/adminAuth";
import {
  getMaskedIntegrationsForAdmin,
  saveIntegrations,
  getRuntimeIntegrations,
} from "@/lib/integrationsStore";
import { sendEmail, sendTelegramMessage } from "@/lib/notifications";
import { postProductToInstagram, postProductToPinterest } from "@/lib/socialPoster";

export default async function handler(req, res) {
  const decoded = authenticateRequest(req);
  if (!decoded) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method === "GET") {
    try {
      const settings = await getMaskedIntegrationsForAdmin();
      return res.status(200).json({ success: true, settings });
    } catch (err) {
      return res.status(500).json({ error: err.message || "Failed to load integrations" });
    }
  }

  if (req.method === "PUT") {
    try {
      if (!req.body || typeof req.body !== "object") {
        return res.status(400).json({ error: "Invalid request body" });
      }
      await saveIntegrations(req.body);
      const settings = await getMaskedIntegrationsForAdmin();
      return res.status(200).json({ success: true, settings });
    } catch (err) {
      return res.status(500).json({ error: err.message || "Failed to save integrations" });
    }
  }

  if (req.method === "POST") {
    const { action, product, toEmail } = req.body || {};

    if (action === "test_smtp") {
      const rt = await getRuntimeIntegrations();
      const target = String(toEmail || rt.smtp.adminEmails?.[0] || rt.smtp.fromEmail || "").trim();
      if (!target) {
        return res.status(400).json({ error: "Add at least one admin email address first." });
      }
      const result = await sendEmail({
        to: target,
        subject: "SMTP Test — HandmadeBestSeller Notifications",
        html: `<p>Your SMTP email settings are working properly! You will receive order, payment, chat, ticket, and partner notifications here.</p>`,
        text: "Your SMTP email settings are working properly!",
      });
      if (!result.sent) {
        return res.status(400).json({ error: result.reason || "Test email failed." });
      }
      return res.status(200).json({ success: true, message: `Test email sent to ${target}` });
    }

    if (action === "test_telegram") {
      const result = await sendTelegramMessage(
        "Test alert from HandmadeBestSeller Admin Dashboard! Your Telegram bot notifications are connected."
      );
      if (!result.sent) {
        return res.status(400).json({ error: result.reason || "Telegram test failed." });
      }
      return res.status(200).json({ success: true, message: "Test message sent to Telegram!" });
    }

    if (action === "post_instagram") {
      if (!product?.title || !product?.image_url) {
        return res.status(400).json({ error: "Valid product title and image_url required." });
      }
      const result = await postProductToInstagram(product);
      if (!result.ok) {
        return res.status(400).json({ error: result.reason || "Instagram post failed." });
      }
      return res.status(200).json({ success: true, postId: result.postId });
    }

    if (action === "post_pinterest") {
      if (!product?.title || !product?.image_url) {
        return res.status(400).json({ error: "Valid product title and image_url required." });
      }
      const result = await postProductToPinterest(product);
      if (!result.ok) {
        return res.status(400).json({ error: result.reason || "Pinterest post failed." });
      }
      return res.status(200).json({ success: true, pinId: result.pinId });
    }

    return res.status(400).json({ error: "Unknown action" });
  }

  res.setHeader("Allow", ["GET", "PUT", "POST"]);
  return res.status(405).json({ error: "Method not allowed" });
}
