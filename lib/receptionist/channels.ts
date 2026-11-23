/**
 * Outbound messages to clients on each channel.
 * Put at: lib/receptionist/channels.ts
 *
 * Env: GRAPH_VERSION (default v25.0, check Meta's changelog), WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID,
 *      INSTAGRAM_ACCESS_TOKEN (starting token, auto-refreshed afterwards), INSTAGRAM_ACCOUNT_ID
 */

import { getInstagramToken } from "./igtoken";
import type { Conv } from "./types";

const GRAPH = process.env.GRAPH_VERSION || "v25.0";

export type SendResult = { ok: boolean; reason?: string };

type MetaError = { error?: { code?: number; message?: string } };

async function postJson(url: string, token: string, body: unknown): Promise<SendResult> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => ({}))) as MetaError;
    console.error("[receptionist] send failed", res.status, JSON.stringify(data));
    if (data.error?.code === 131047) return { ok: false, reason: "outside the 24-hour reply window" };
    return { ok: false, reason: data.error?.message || `HTTP ${res.status}` };
  } catch (err) {
    console.error("[receptionist] send error", err);
    return { ok: false, reason: "network error" };
  }
}

/* ── WhatsApp Cloud API ── */

export async function sendWhatsApp(to: string, text: string, buttons: string[] = []): Promise<SendResult> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) return { ok: false, reason: "WhatsApp is not configured" };
  const url = `https://graph.facebook.com/${GRAPH}/${phoneId}/messages`;

  const quick = buttons.map((b) => b.trim()).filter(Boolean).slice(0, 3);
  if (quick.length && text.length <= 1000) {
    return postJson(url, token, {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "interactive",
      interactive: {
        type: "button",
        body: { text },
        action: { buttons: quick.map((t, i) => ({ type: "reply", reply: { id: `chip${i}`, title: t.slice(0, 20) } })) },
      },
    });
  }
  return postJson(url, token, {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "text",
    text: { body: text.slice(0, 4000) },
  });
}

export async function markWhatsAppRead(messageId: string): Promise<void> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) return;
  await postJson(`https://graph.facebook.com/${GRAPH}/${phoneId}/messages`, token, {
    messaging_product: "whatsapp",
    status: "read",
    message_id: messageId,
  });
}

/* ── Instagram (Instagram API with Instagram Login) ── */

function chunk(text: string, size: number): string[] {
  const out: string[] = [];
  let rest = text.trim();
  while (rest.length > size) {
    let cut = rest.lastIndexOf(" ", size);
    if (cut < size * 0.5) cut = size;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

export async function sendInstagram(igsid: string, text: string): Promise<SendResult> {
  const token = await getInstagramToken(); // auto-refreshed copy if available
  const igId = process.env.INSTAGRAM_ACCOUNT_ID || "me";
  if (!token) return { ok: false, reason: "Instagram is not configured" };
  const url = `https://graph.instagram.com/${GRAPH}/${igId}/messages`;
  for (const part of chunk(text, 900)) {
    const r = await postJson(url, token, { recipient: { id: igsid }, message: { text: part } });
    if (!r.ok) return r;
  }
  return { ok: true };
}

/** Sends the owner's (or bot's) message to the client on whatever channel they are using. */
export async function deliverToClient(conv: Conv, text: string): Promise<SendResult> {
  switch (conv.channel) {
    case "web":
      return { ok: true }; // the website chat picks it up by polling
    case "whatsapp":
      return sendWhatsApp(conv.userId, text);
    case "instagram":
      return sendInstagram(conv.userId, text);
  }
}
