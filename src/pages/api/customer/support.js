// src/pages/api/customer/support.js
import crypto from "crypto";
import {
  authenticateCustomer,
  getOrders,
  getSupportMessages,
  saveSupportMessages,
  getAgentsConfig,
  buildWhatsAppUrl,
  DEFAULT_SUPPORT_AGENTS,
} from "@/lib/customerAuth";

const MIN_ISSUE_EXPLANATION_CHARS = 600;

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
    const {
      type = "support_chat",
      agentId,
      subject = "",
      message,
      threadId = null,
      orderId = "",
      orderNumber = "",
      reportedItems = [],
      explanation = "",
    } = req.body || {};

    const all = await getSupportMessages();
    const now = new Date().toISOString();

    // --- Structured Issue / Return Report Flow ---
    if (type === "issue_report") {
      const orders = await getOrders();
      const order = orders.find(
        (o) =>
          o.customerId === authed.id &&
          ((orderId && o.id === orderId) ||
            (orderNumber && o.orderNumber === orderNumber))
      );

      if (!order) {
        return res.status(404).json({ error: "Selected order was not found." });
      }

      if (String(order.status || "").trim().toLowerCase() !== "delivered") {
        return res.status(400).json({
          error: "Your order it's on way",
          code: "ORDER_NOT_DELIVERED",
        });
      }

      const normalizedItems = (Array.isArray(reportedItems) ? reportedItems : [])
        .map((it) => ({
          itemIndex: Number.isFinite(Number(it?.itemIndex)) ? Number(it.itemIndex) : 0,
          title: String(it?.title || "").trim(),
          sku: String(it?.sku || "").trim(),
          variation: String(it?.variation || "").trim(),
          qty: Math.max(1, parseInt(it?.qty, 10) || 1),
          price: it?.price ?? "",
        }))
        .filter((it) => it.title);

      if (normalizedItems.length === 0) {
        return res.status(400).json({
          error: "Please select at least one item and its variation from your order.",
        });
      }

      const missingVariation = normalizedItems.some((it) => !it.variation);
      if (missingVariation) {
        return res.status(400).json({
          error: "Please choose the product variation for every selected item.",
        });
      }

      const cleanExplanation = String(explanation || "").trim();
      if (cleanExplanation.length < MIN_ISSUE_EXPLANATION_CHARS) {
        return res.status(400).json({
          error: `Please write at least ${MIN_ISSUE_EXPLANATION_CHARS} characters explaining why you are reporting an issue or requesting a return (${cleanExplanation.length}/${MIN_ISSUE_EXPLANATION_CHARS}).`,
        });
      }

      const agent =
        agents.find((a) => a.id === agentId) || agents[0] || DEFAULT_SUPPORT_AGENTS[0];
      const orderTotal = Number(order.total ?? order.subtotal ?? 0) || 0;

      const itemsSummaryText = normalizedItems
        .map(
          (it, idx) =>
            `${idx + 1}. ${it.title} | SKU: ${it.sku || "N/A"} | Variation: ${it.variation}`
        )
        .join("\n");

      const formattedIssueMessage = [
        `Order Number: ${order.orderNumber} (Total: $${orderTotal.toFixed(2).replace(/\.00$/, "")})`,
        `Shipping Address: ${authed.shippingAddress || order.shippingAddress || "—"}`,
        authed.phone ? `Phone: ${authed.phone}` : "",
        `Reported Items:\n${itemsSummaryText}`,
        `\nCustomer Explanation (${cleanExplanation.length} chars):\n${cleanExplanation}`,
      ]
        .filter(Boolean)
        .join("\n");

      const savedIssue = {
        id: `msg_${crypto.randomBytes(6).toString("hex")}`,
        type: "issue_report",
        customerId: authed.id,
        customerName: authed.name,
        customerEmail: authed.email,
        customerPhone: authed.phone || "",
        customerBusinessName: authed.businessName || "",
        customerShippingAddress: authed.shippingAddress || order.shippingAddress || "",
        agentId: agent.id,
        agentName: agent.name,
        orderId: order.id,
        orderNumber: order.orderNumber,
        orderTotal,
        orderStatus: order.status,
        reportedItems: normalizedItems,
        explanation: cleanExplanation,
        subject: `Issue Report — Order ${order.orderNumber}`,
        message: formattedIssueMessage,
        status: "Open",
        reply: "",
        thread: [
          {
            id: `t_${crypto.randomBytes(4).toString("hex")}`,
            sender: "customer",
            senderName: authed.name,
            text: formattedIssueMessage,
            createdAt: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      all.unshift(savedIssue);
      await saveSupportMessages(all);

      const waText = `Issue Report from ${authed.name} (${authed.email})\nOrder: ${order.orderNumber}\nItems: ${normalizedItems.map((i) => `${i.title} [${i.sku || "N/A"}] (${i.variation})`).join(", ")}\n\n${cleanExplanation.slice(0, 400)}`;
      const whatsappUrl = buildWhatsAppUrl(agent.whatsappNumber, waText);

      const token = process.env.TELEGRAM_BOT_TOKEN;
      const chatId = process.env.TELEGRAM_CHAT_ID;
      if (token && chatId) {
        try {
          const text = `*New Issue Report — ${order.orderNumber}*\n*Customer:* ${authed.name} (${authed.email})\n*Items:* ${normalizedItems.map((i) => `${i.title} (${i.sku || "N/A"} · ${i.variation})`).join("; ")}\n\n${cleanExplanation.slice(0, 800)}`;
          await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" }),
          });
        } catch (e) {
          console.error("Telegram issue notification error:", e.message);
        }
      }

      return res.status(201).json({
        success: true,
        message: savedIssue,
        whatsappUrl,
      });
    }

    // --- Standard Support Chat Flow ---
    const agent = agents.find((a) => a.id === agentId);
    if (!agent) {
      return res.status(400).json({ error: "Please choose a support agent." });
    }
    const cleanMsg = String(message || "").trim();
    if (!cleanMsg) {
      return res.status(400).json({ error: "Please enter a message." });
    }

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
        type: "support_chat",
        customerId: authed.id,
        customerName: authed.name,
        customerEmail: authed.email,
        customerPhone: authed.phone || "",
        customerShippingAddress: authed.shippingAddress || "",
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