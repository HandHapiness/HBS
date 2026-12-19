import crypto from "crypto";
import {
  authenticateCustomer,
  getSupportMessages,
  saveSupportMessages,
  SUPPORT_AGENTS,
} from "@/lib/customerAuth";

export default async function handler(req, res) {
  const authed = authenticateCustomer(req);
  if (!authed) return res.status(401).json({ error: "Unauthorized" });

  if (req.method === "GET") {
    const all = getSupportMessages();
    const mine = all
      .filter((m) => m.customerId === authed.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return res.status(200).json({
      success: true,
      agents: SUPPORT_AGENTS,
      messages: mine,
    });
  }

  if (req.method === "POST") {
    const { agentId, subject = "", message } = req.body || {};
    const agent = SUPPORT_AGENTS.find((a) => a.id === agentId);
    if (!agent) {
      return res.status(400).json({ error: "Please choose a support agent (Sarah, Yassir, or Sufiane)." });
    }
    const cleanMsg = String(message || "").trim();
    if (!cleanMsg) {
      return res.status(400).json({ error: "Please enter a message." });
    }

    const entry = {
      id: `msg_${crypto.randomBytes(6).toString("hex")}`,
      customerId: authed.id,
      customerName: authed.name,
      customerEmail: authed.email,
      agentId: agent.id,
      agentName: agent.name,
      subject: String(subject || "").trim() || "Wholesale Support Request",
      message: cleanMsg,
      status: "Open",
      reply: "",
      createdAt: new Date().toISOString(),
    };

    const all = getSupportMessages();
    all.unshift(entry);
    saveSupportMessages(all);

    // Notify Telegram if configured
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (token && chatId) {
      try {
        const text = `*Support Message for ${agent.name}*\n*From:* ${authed.name} (${authed.email})\n*Subject:* ${entry.subject}\n\n${cleanMsg}`;
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" }),
        });
      } catch (e) {
        console.error("Telegram support notification error:", e.message);
      }
    }

    return res.status(201).json({ success: true, message: entry });
  }

  res.setHeader("Allow", ["GET", "POST"]);
  return res.status(405).json({ error: "Method not allowed" });
}
