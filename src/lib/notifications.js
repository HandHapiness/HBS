// src/lib/notifications.js
// Centralized SMTP email (multi-recipient admin + customer lifecycle) & Telegram bot notification engine.
import nodemailer from "nodemailer";
import { getRuntimeIntegrations } from "./integrationsStore";
import { getContentLive } from "@/pages/api/admin/content";
import { sanitizeBranding, replaceBrandText } from "./branding";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatEmailWrapper(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#f4f2ef;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1a1a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e7e2dc;">
    <div style="background:#3b2314;color:#ffffff;padding:22px 26px;">
      <div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;opacity:0.8;">HandmadeBestSeller</div>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;line-height:1.3;">${escapeHtml(title)}</h1>
    </div>
    <div style="padding:24px 26px;font-size:14px;line-height:1.65;color:#2b2b2b;">
      ${bodyHtml}
    </div>
    <div style="padding:16px 26px;background:#faf8f5;border-top:1px solid #eee7df;font-size:12px;color:#777;">
      HandmadeBestSeller · Handcrafted in Marrakech, Morocco · <a href="mailto:contact@handmadebestseller.com" style="color:#3b2314;">contact@handmadebestseller.com</a>
    </div>
  </div>
</body>
</html>`;
}

let cachedTransportKey = "";
let cachedTransporter = null;

function getTransporter(smtp) {
  const key = `${smtp.host}:${smtp.port}:${smtp.secure}:${smtp.username}:${smtp.password}`;
  if (cachedTransporter && cachedTransportKey === key) return cachedTransporter;
  cachedTransportKey = key;
  cachedTransporter = nodemailer.createTransport({
    host: smtp.host,
    port: Number(smtp.port) || 587,
    secure: Boolean(smtp.secure || Number(smtp.port) === 465),
    auth: smtp.username
      ? { user: smtp.username, pass: smtp.password }
      : undefined,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
  return cachedTransporter;
}

export async function sendEmail({ to, subject, html, text }) {
  const rt = await getRuntimeIntegrations();
  const smtp = rt.smtp;
  if (!smtp.enabled || !smtp.host || !smtp.fromEmail) {
    return { sent: false, reason: "SMTP is not enabled or configured." };
  }
  const recipients = (Array.isArray(to) ? to : [to])
    .map((e) => String(e || "").trim())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

  if (recipients.length === 0) {
    return { sent: false, reason: "No valid recipient email address." };
  }

  try {
    const contentWrap = await getContentLive().catch(() => ({ content: null }));
    const branding = sanitizeBranding(contentWrap?.content?.header);
    const finalFromName = replaceBrandText(smtp.fromName || branding.brandCompactName, branding);
    const transporter = getTransporter(smtp);
    const fromHeader = finalFromName
      ? `"${finalFromName.replace(/["\r\n]/g, "")}" <${smtp.fromEmail}>`
      : smtp.fromEmail;
    await transporter.sendMail({
      from: fromHeader,
      to: recipients.join(", "),
      subject: replaceBrandText(String(subject || `${branding.brandCompactName} Notification`).slice(0, 200), branding),
      html: typeof html === "string" ? replaceBrandText(html, branding) : html,
      text: typeof text === "string" ? replaceBrandText(text, branding) : text,
    });
    return { sent: true, recipients };
  } catch (err) {
    console.error("SMTP send error:", err?.message || err);
    return { sent: false, reason: err?.message || "SMTP send failed" };
  }
}

export async function sendTelegramMessage(text) {
  const rt = await getRuntimeIntegrations();
  const tg = rt.telegram;
  if (!tg.enabled || !tg.botToken || !tg.chatId) {
    return { sent: false, reason: "Telegram bot is not enabled or configured." };
  }

  try {
    // Plain text mode avoids injection/broken Markdown parse errors from user-supplied text
    const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(tg.botToken)}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: tg.chatId,
        text: String(text || "").slice(0, 4000),
        disable_web_page_preview: true,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return { sent: false, reason: data.description || "Telegram API error" };
    }
    return { sent: true };
  } catch (err) {
    console.error("Telegram send error:", err?.message || err);
    return { sent: false, reason: err?.message || "Telegram request failed" };
  }
}

export async function notifyAdmins({ title, lines = [], emailSubject }) {
  const rt = await getRuntimeIntegrations();
  const plainText = [title, "", ...lines].join("\n");
  const htmlRows = lines
    .map((line) => `<p style="margin:0 0 8px;">${escapeHtml(line)}</p>`)
    .join("");

  const [tgResult, emailResult] = await Promise.all([
    sendTelegramMessage(plainText),
    rt.smtp.adminEmails?.length > 0
      ? sendEmail({
          to: rt.smtp.adminEmails,
          subject: emailSubject || `[Admin Alert] ${title}`,
          html: formatEmailWrapper(title, htmlRows),
          text: plainText,
        })
      : Promise.resolve({ sent: false, reason: "No admin notification emails configured." }),
  ]);

  return { telegram: tgResult, email: emailResult };
}

function renderOrderItemsHtml(items = []) {
  if (!Array.isArray(items) || items.length === 0) return "";
  return `<table style="width:100%;border-collapse:collapse;margin:14px 0;">
    ${items
      .map((it) => {
        const meta = [it.selectedSize, it.selectedColor, it.note].filter(Boolean).join(" · ");
        return `<tr>
          <td style="padding:8px 0;border-bottom:1px solid #eee;">
            <strong>${escapeHtml(it.title || "Item")}</strong>
            ${meta ? `<div style="font-size:12px;color:#666;">${escapeHtml(meta)}</div>` : ""}
          </td>
          <td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;white-space:nowrap;">
            ×${escapeHtml(it.qty || 1)}
          </td>
        </tr>`;
      })
      .join("")}
  </table>`;
}

export async function notifyOrderReceived(order) {
  const lines = [
    `Order: ${order.orderNumber}`,
    `Customer: ${order.customerName || "Guest"} (${order.customerEmail || "N/A"})`,
    order.customerPhone ? `Phone: ${order.customerPhone}` : "",
    order.shippingAddress ? `Shipping: ${order.shippingAddress}` : "",
    `Payment Method: ${String(order.paymentMethod || "stripe").toUpperCase()}`,
    `Total: ${order.currency || "USD"} ${Number(order.subtotal || 0).toFixed(2)}`,
    `Items: ${(order.items || []).map((i) => `${i.qty || 1}x ${i.title}${i.selectedSize ? ` (${i.selectedSize})` : ""}${i.selectedColor ? ` [${i.selectedColor}]` : ""}`).join(" | ")}`,
  ].filter(Boolean);

  const tasks = [
    notifyAdmins({
      title: `New Order ${order.orderNumber} (Awaiting Payment Confirmation)`,
      emailSubject: `New Order ${order.orderNumber} — ${order.customerName || order.customerEmail}`,
      lines,
    }),
  ];

  if (order.customerEmail) {
    const html = formatEmailWrapper(
      `We Received Your Order (${order.orderNumber})`,
      `<p>Hi ${escapeHtml(order.customerName || "there")},</p>
       <p>Thank you for shopping with <strong>HandmadeBestSeller</strong>. We have received your order and are waiting to confirm your payment.</p>
       <p style="background:#faf6f1;padding:12px 14px;border-radius:10px;border:1px solid #e6dacd;">
         <strong>Order Number:</strong> ${escapeHtml(order.orderNumber)}<br/>
         <strong>Total:</strong> ${escapeHtml(order.currency || "USD")} ${Number(order.subtotal || 0).toFixed(2)}<br/>
         <strong>Payment Status:</strong> Waiting for payment confirmation
       </p>
       ${renderOrderItemsHtml(order.items)}
       <p>As soon as your payment is confirmed, we will send you a second email confirming receipt and begin crafting your order.</p>`
    );
    tasks.push(
      sendEmail({
        to: order.customerEmail,
        subject: `Order Received — ${order.orderNumber} | HandmadeBestSeller`,
        html,
        text: `Hi ${order.customerName || "there"}, we received your order ${order.orderNumber} and are waiting to confirm payment. Total: ${order.currency || "USD"} ${Number(order.subtotal || 0).toFixed(2)}.`,
      })
    );
  }

  return Promise.allSettled(tasks);
}

export async function notifyPaymentConfirmed(order) {
  const lines = [
    `Order: ${order.orderNumber}`,
    `Customer: ${order.customerName || "Guest"} (${order.customerEmail || "N/A"})`,
    `Amount Paid: ${order.currency || "USD"} ${Number(order.subtotal || 0).toFixed(2)}`,
    `Gateway: ${String(order.paymentMethod || "stripe").toUpperCase()}`,
    order.shippingAddress ? `Shipping: ${order.shippingAddress}` : "",
  ].filter(Boolean);

  const tasks = [
    notifyAdmins({
      title: `Payment Confirmed — ${order.orderNumber}`,
      emailSubject: `Payment Received: ${order.orderNumber} (${order.currency || "USD"} ${Number(order.subtotal || 0).toFixed(2)})`,
      lines,
    }),
  ];

  if (order.customerEmail) {
    const html = formatEmailWrapper(
      `Payment Confirmed — ${order.orderNumber}`,
      `<p>Hi ${escapeHtml(order.customerName || "there")},</p>
       <p>Great news! Your payment for order <strong>${escapeHtml(order.orderNumber)}</strong> has been confirmed.</p>
       <p style="background:#eefbf3;padding:12px 14px;border-radius:10px;border:1px solid #bbf7d0;color:#14532d;">
         <strong>Amount Paid:</strong> ${escapeHtml(order.currency || "USD")} ${Number(order.subtotal || 0).toFixed(2)}<br/>
         <strong>Payment Method:</strong> ${escapeHtml(String(order.paymentMethod || "stripe").toUpperCase())}
       </p>
       ${renderOrderItemsHtml(order.items)}
       <p>Our Marrakech workshop is now preparing your order. We will email you your tracking number as soon as it ships.</p>`
    );
    tasks.push(
      sendEmail({
        to: order.customerEmail,
        subject: `Payment Confirmed — ${order.orderNumber} | HandmadeBestSeller`,
        html,
        text: `Your payment for order ${order.orderNumber} has been confirmed. Amount: ${order.currency || "USD"} ${Number(order.subtotal || 0).toFixed(2)}.`,
      })
    );
  }

  return Promise.allSettled(tasks);
}

export async function notifyOrderUpdated(order, changes = {}) {
  if (!order.customerEmail) return;
  const rows = [];
  if (changes.status) rows.push(`<strong>Status:</strong> ${escapeHtml(order.status)}`);
  if (changes.trackingNumber) {
    rows.push(`<strong>Tracking Number:</strong> ${escapeHtml(order.trackingNumber)}`);
  }
  if (changes.carrier) rows.push(`<strong>Carrier:</strong> ${escapeHtml(order.carrier)}`);

  const subject = changes.trackingNumber
    ? `Tracking Number Added — Order ${order.orderNumber}`
    : `Order Update — ${order.orderNumber} (${order.status})`;

  const html = formatEmailWrapper(
    `Update on Your Order ${order.orderNumber}`,
    `<p>Hi ${escapeHtml(order.customerName || "there")},</p>
     <p>There is a new update on your order <strong>${escapeHtml(order.orderNumber)}</strong>:</p>
     <p style="background:#faf6f1;padding:12px 14px;border-radius:10px;border:1px solid #e6dacd;">
       ${rows.join("<br/>") || `<strong>Status:</strong> ${escapeHtml(order.status)}`}
     </p>
     <p>You can also view the latest order status anytime in your account dashboard.</p>`
  );

  return sendEmail({
    to: order.customerEmail,
    subject,
    html,
    text: `Order ${order.orderNumber} update — Status: ${order.status}${order.trackingNumber ? `, Tracking: ${order.trackingNumber}` : ""}${order.carrier ? ` (${order.carrier})` : ""}.`,
  });
}

export async function notifySupportReply(msg, replyText) {
  if (!msg?.customerEmail) return;
  const html = formatEmailWrapper(
    `New Reply: ${msg.subject || "Support Request"}`,
    `<p>Hi ${escapeHtml(msg.customerName || "there")},</p>
     <p>Our team (${escapeHtml(msg.agentName || "Support")}) has replied to your message:</p>
     <div style="background:#faf6f1;padding:14px 16px;border-radius:10px;border-left:4px solid #3b2314;white-space:pre-line;">
       ${escapeHtml(replyText)}
     </div>
     <p style="margin-top:16px;">You can continue the conversation inside your account dashboard.</p>`
  );

  return sendEmail({
    to: msg.customerEmail,
    subject: `Reply to your message: ${msg.subject || "Support Request"}`,
    html,
    text: `Reply from ${msg.agentName || "HandmadeBestSeller"}:\n\n${replyText}`,
  });
}

export async function notifyPartnerInquiry(inquiry) {
  const lines = [
    `Name: ${inquiry.name}`,
    inquiry.company ? `Company / Store: ${inquiry.company}` : "",
    `Email: ${inquiry.email}`,
    inquiry.phone ? `Phone / WhatsApp: ${inquiry.phone}` : "",
    `Request Type: ${inquiry.requestType}`,
    "",
    inquiry.message,
  ].filter(Boolean);

  const tasks = [
    notifyAdmins({
      title: `New Partner Inquiry — ${inquiry.name}`,
      emailSubject: `Partner Inquiry: ${inquiry.requestType} — ${inquiry.name}`,
      lines,
    }),
  ];

  if (inquiry.email) {
    const html = formatEmailWrapper(
      "We Received Your Partner Request",
      `<p>Hi ${escapeHtml(inquiry.name)},</p>
       <p>Thank you for reaching out about partnering with <strong>HandmadeBestSeller</strong>. We have received your message and will reply within <strong>48 hours maximum</strong>.</p>
       <p style="background:#faf6f1;padding:12px 14px;border-radius:10px;border:1px solid #e6dacd;">
         <strong>Request Type:</strong> ${escapeHtml(inquiry.requestType)}<br/>
         <strong>Message:</strong><br/>
         <span style="white-space:pre-line;">${escapeHtml(inquiry.message)}</span>
       </p>`
    );
    tasks.push(
      sendEmail({
        to: inquiry.email,
        subject: "We received your Partner Inquiry — HandmadeBestSeller",
        html,
        text: `Hi ${inquiry.name}, we received your partner inquiry and will respond within 48 hours maximum.`,
      })
    );
  }

  return Promise.allSettled(tasks);
}
