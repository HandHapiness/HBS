// src/pages/api/contact.js
import crypto from "crypto";
import { getSupportMessages, saveSupportMessages } from "@/lib/customerAuth";
import { notifyAdmins } from "@/lib/notifications";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const name = String(req.body?.name || "").trim().slice(0, 120);
  const email = String(req.body?.email || "").trim().toLowerCase().slice(0, 160);
  const message = String(req.body?.message || "").trim().slice(0, 3000);

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message) {
    return res.status(400).json({ error: "Name, valid email, and message are required." });
  }

  try {
    const now = new Date().toISOString();
    const all = await getSupportMessages();
    const entry = {
      id: `msg_${crypto.randomBytes(6).toString("hex")}`,
      type: "contact_form",
      customerId: "",
      customerName: name,
      customerEmail: email,
      agentId: "sarah",
      agentName: "Support Team",
      subject: `Contact Form — ${name}`,
      message,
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
    all.unshift(entry);
    await saveSupportMessages(all);

    const notifyResult = await notifyAdmins({
      title: `New Contact Message — ${name}`,
      emailSubject: `Contact Form: ${name}`,
      lines: [`From: ${name} (${email})`, "", message],
    });

    if (!notifyResult.telegram.sent && !notifyResult.email.sent) {
      // Still succeed because message is saved in Admin → Support & WhatsApp inbox
      return res.status(200).json({
        success: true,
        message: "Message saved! Our team will reply soon.",
      });
    }

    return res.status(200).json({ success: true, message: "Message sent successfully!" });
  } catch (error) {
    console.error("Error handling contact form:", error);
    return res.status(500).json({ error: "Internal Server Error." });
  }
}
