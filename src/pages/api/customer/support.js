// src/pages/api/customer/support.js
import crypto from "crypto";
import {
  authenticateCustomer,
  getSupportMessages,
  saveSupportMessages,
  getAgentsConfig,
  buildWhatsAppUrl,
} from "@/lib/customerAuth";

function sanitizeAgentForClient(agent) {
  return {
    id: agent.id,
    name: agent.name,
    role: agent.role,
    description: agent.description,
    initials: agent.initials,
    accent: agent.accent,
    availability: agent.availability,
    hasWhatsApp: Boolean(String(agent.whatsappNumber || "").replace(/[^0-9]/g, "")),
    whatsappNumber: agent.whatsappNumber || "",
  };
}

export default async function handler(req, res) {
  const authed = await authenticateCustomer(req);
  if (!authed) return res.status(401).json({ error: "Unauthorized" });

  res.setHeader("Cache-Control", "no-store, max-age=0");

  const agents = await getAgentsConfig();

  if (req.method === "GET") {
    const all = await getSupportMessages();
    const mine = all
      .filter((m) => m.customerId === authed.id)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    return res.status(200).json({
      success: true,
      agents: agents.map(sanitizeAgentForClient),
      messages: mine,
    });
  }

  if (req.method === "POST") {
    const { agentId, subject = "", message, threadId = null } = req.body || {};
    const agent = agents.find((a) => a.id === agentId);
    if (!agent) {
      return res.status(400).json({ error: "Please choose a support agent." });
    }
    const cleanMsg = String(message || "").trim();
    if (!cleanMsg) {
      return res.status(400).json({ error: "Please enter a message." });
    }

    const all = await getSupportMessages();
    const now = new Date().toISOString();

    let savedEntry;
    if (threadId) {
      const idx = all.findIndex((m) => m.id === threadId && m.customerId === authed.id);
      if (idx !== -1) {
        if (!Array.isArray(all[idx].thread)) {
          all[idx].thread = [
            {
              id: `t_${all[idx].id}`,
              sender: "customer",
              senderName: all[idx].customerName,
              text: all[idx].message,
              createdAt: all[idx].createdAt,
            },
            ...(all[idx].reply
              ? [
                  {
                    id: `r_${all[idx].id}`,
                    sender: "agent",
                    senderName: all[idx].agentName,
                    text: all[idx].reply,
                    createdAt: all[idx].repliedAt || all[idx].createdAt,
                  },
                ]
              : []),
          ];
        }
        all[idx].thread.push({
          id: `t_${crypto.randomBytes(4).toString("hex")}`,
          sender: "customer",
          senderName: authed.name,
          text: cleanMsg,
          createdAt: now,
        });
        all[idx].status = "Open";
        all[idx].updatedAt = now;
        savedEntry = all[idx];
      }
    }

    if (!savedEntry) {
      savedEntry = {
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
        thread: [
          {
            id: `t_${crypto.randomBytes(4).toString("hex")}`,
            sender: "customer",
            senderName: authed.name,
            text: cleanMsg,
            createdAt: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      all.unshift(savedEntry);
    }

    await saveSupportMessages(all);

    const waText = `Hello ${agent.name}, I'm ${authed.name} (${authed.email}) from HandmadeBestSeller.\nSubject: ${savedEntry.subject}\n\n${cleanMsg}`;
    const whatsappUrl = buildWhatsAppUrl(agent.whatsappNumber, waText);

    // Optional server-side WhatsApp push via CallMeBot if agent has an API key configured
    if (agent.whatsappNumber && agent.whatsappApiKey) {
      const digits = String(agent.whatsappNumber).replace(/[^0-9]/g, "");
      try {
        const cbUrl = `https://api.callmebot.com/whatsapp.php?phone=${digits}&text=${encodeURIComponent(waText)}&apikey=${encodeURIComponent(agent.whatsappApiKey)}`;
        await fetch(cbUrl);
      } catch (e) {
        console.error("WhatsApp CallMeBot notify error:", e.message);
      }
    }

    // Notify Telegram if configured
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (token && chatId) {
      try {
        const text = `*Support Message for ${agent.name}*\n*From:* ${authed.name} (${authed.email})\n*Subject:* ${savedEntry.subject}\n\n${cleanMsg}`;
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" }),
        });
      } catch (e) {
        console.error("Telegram support notification error:", e.message);
      }
    }

    return res.status(201).json({
      success: true,
      message: savedEntry,
      whatsappUrl,
    });
  }

  res.setHeader("Allow", ["GET", "POST"]);
  return res.status(405).json({ error: "Method not allowed" });
}