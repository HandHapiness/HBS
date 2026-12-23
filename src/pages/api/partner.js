// src/pages/api/partner.js
// Handles Become a Partner inquiries: saves to support inbox + alerts admin emails & Telegram + confirms to sender.
import crypto from "crypto";
import { getSupportMessages, saveSupportMessages } from "@/lib/customerAuth";
import { notifyPartnerInquiry } from "@/lib/notifications";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body || {};
  const name = String(body.name || "").trim().slice(0, 120);
  const company = String(body.company || "").trim().slice(0, 140);
  const email = String(body.email || "").trim().toLowerCase().slice(0, 160);
  const phone = String(body.phone || "").trim().slice(0, 60);
  const requestType = String(body.requestType || "CSV Product Feed & Images").trim().slice(0, 100);
  const message = String(body.message || "").trim().slice(0, 3000);

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message) {
    return res.status(400).json({
      error: "Please enter your name, a valid email address, and your message.",
    });
  }

  try {
    const now = new Date().toISOString();
    const inquiry = {
      id: `msg_${crypto.randomBytes(6).toString("hex")}`,
      type: "partner_inquiry",
      customerId: "",
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      customerBusinessName: company,
      company,
      requestType,
      agentId: "sufiane",
      agentName: "Partnership Team",
      subject: `Partner Request: ${requestType}${company ? ` — ${company}` : ""}`,
      message: [
        company ? `Company / Store: ${company}` : "",
        phone ? `Phone / WhatsApp: ${phone}` : "",
        `Request Type: ${requestType}`,
        "",
        message,
      ]
        .filter(Boolean)
        .join("\n"),
      status: "Open",
      reply: "",
      thread: [
        {
          id: `t_${crypto.randomBytes(4).toString("hex")}`,
          sender: "customer",
          senderName: name,
          text: message,
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    const all = await getSupportMessages();
    all.unshift(inquiry);
    await saveSupportMessages(all);

    notifyPartnerInquiry({
      name,
      company,
      email,
      phone,
      requestType,
      message,
    }).catch((e) => console.error("Partner notify error:", e?.message));

    return res.status(201).json({
      success: true,
      message: "We have received your message and will reply to you within 48 hours maximum.",
    });
  } catch (err) {
    console.error("Partner form error:", err);
    return res.status(500).json({ error: "Could not submit your request. Please try again." });
  }
}
