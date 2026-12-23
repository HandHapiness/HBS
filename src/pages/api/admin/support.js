// src/pages/api/admin/support.js
import crypto from "crypto";
import { authenticateRequest } from "@/lib/adminAuth";
import {
  getSupportMessages,
  saveSupportMessages,
  getAgentsConfig,
  saveAgentsConfig,
} from "@/lib/customerAuth";
import { notifySupportReply } from "@/lib/notifications";

export default async function handler(req, res) {
  const decoded = authenticateRequest(req);
  if (!decoded) return res.status(401).json({ error: "Unauthorized" });

  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method === "GET") {
    const allMessages = await getSupportMessages();
    const messages = allMessages.sort(
      (a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt)
    );
    const agents = await getAgentsConfig();
    return res.status(200).json({ success: true, messages, agents });
  }

  // Reply to a customer support message
  if (req.method === "POST") {
    const { messageId, reply, status = "Replied" } = req.body || {};
    const cleanReply = String(reply || "").trim();
    if (!messageId || !cleanReply) {
      return res.status(400).json({ error: "messageId and reply are required." });
    }

    const messages = await getSupportMessages();
    const idx = messages.findIndex((m) => m.id === messageId);
    if (idx === -1) return res.status(404).json({ error: "Support message not found." });

    const now = new Date().toISOString();
    const msg = messages[idx];
    if (!Array.isArray(msg.thread)) {
      msg.thread = [
        {
          id: `t_${msg.id}`,
          sender: "customer",
          senderName: msg.customerName,
          text: msg.message,
          createdAt: msg.createdAt,
        },
        ...(msg.reply
          ? [
              {
                id: `r_${msg.id}`,
                sender: "agent",
                senderName: msg.agentName,
                text: msg.reply,
                createdAt: msg.repliedAt || msg.createdAt,
              },
            ]
          : []),
      ];
    }

    msg.thread.push({
      id: `r_${crypto.randomBytes(4).toString("hex")}`,
      sender: "agent",
      senderName: msg.agentName,
      text: cleanReply,
      createdAt: now,
    });
    msg.reply = cleanReply;
    msg.repliedAt = now;
    msg.updatedAt = now;
    msg.status = status;

    await saveSupportMessages(messages);
    notifySupportReply(msg, cleanReply).catch((e) =>
      console.error("Support reply email error:", e?.message)
    );
    return res.status(200).json({ success: true, message: msg });
  }

  // Update agents configuration (WhatsApp numbers, roles, API keys, etc.)
  if (req.method === "PUT") {
    const { agents } = req.body || {};
    if (!Array.isArray(agents) || agents.length === 0) {
      return res.status(400).json({ error: "Invalid agents array." });
    }

    const cleaned = agents.map((a) => ({
      id: String(a.id || a.name || `agent_${Date.now()}`)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "_"),
      name: String(a.name || "Agent").trim(),
      role: String(a.role || "Support Specialist").trim(),
      description: String(a.description || "").trim(),
      initials:
        String(a.initials || "")
          .trim()
          .toUpperCase() ||
        String(a.name || "AG")
          .trim()
          .slice(0, 2)
          .toUpperCase(),
      accent: String(a.accent || "#3b2314").trim(),
      availability: String(a.availability || "Online").trim(),
      whatsappNumber: String(a.whatsappNumber || "").trim(),
      whatsappApiKey: String(a.whatsappApiKey || "").trim(),
    }));

    await saveAgentsConfig(cleaned);
    return res.status(200).json({ success: true, agents: cleaned });
  }

  // Update ticket status (e.g. Open -> In Review -> Resolved)
  if (req.method === "PATCH") {
    const { messageId, status } = req.body || {};
    const ALLOWED = ["Open", "In Review", "Replied", "Resolved"];
    if (!messageId || !ALLOWED.includes(status)) {
      return res.status(400).json({ error: "Valid messageId and status are required." });
    }
    const messages = await getSupportMessages();
    const idx = messages.findIndex((m) => m.id === messageId);
    if (idx === -1) return res.status(404).json({ error: "Support message not found." });

    messages[idx].status = status;
    messages[idx].updatedAt = new Date().toISOString();
    await saveSupportMessages(messages);
    return res.status(200).json({ success: true, message: messages[idx] });
  }

  res.setHeader("Allow", ["GET", "POST", "PUT", "PATCH"]);
  return res.status(405).json({ error: "Method not allowed" });
}