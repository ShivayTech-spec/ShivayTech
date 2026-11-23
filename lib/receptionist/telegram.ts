/**
 * Owner control panel over Telegram.
 * Put at: lib/receptionist/telegram.ts
 *
 * Env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_WEBHOOK_SECRET
 */

import { bump, kvSet } from "./store";
import type { AlertRef, Channel, Conv } from "./types";

export type TgButton = { text: string; data: string };

const CHANNEL_LABEL: Record<Channel, string> = { web: "website", whatsapp: "WhatsApp", instagram: "Instagram" };
export const channelLabel = (c: Channel) => CHANNEL_LABEL[c];

async function tg(method: string, body: Record<string, unknown>): Promise<{ ok: boolean; result?: { message_id?: number } } | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as { ok: boolean; result?: { message_id?: number } };
    if (!data.ok) console.error("[receptionist] Telegram error", method, JSON.stringify(data));
    return data;
  } catch (err) {
    console.error("[receptionist] Telegram request failed", method, err);
    return null;
  }
}

/** Sends a message to the owner. Returns the Telegram message id, or null if Telegram is not set up. */
export async function tgSend(text: string, buttons?: TgButton[][]): Promise<number | null> {
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!process.env.TELEGRAM_BOT_TOKEN || !chat) {
    console.warn("[receptionist] Telegram is not configured, message not sent:", text.slice(0, 120));
    return null;
  }
  const r = await tg("sendMessage", {
    chat_id: chat,
    text: text.slice(0, 3900),
    disable_web_page_preview: true,
    ...(buttons ? { reply_markup: { inline_keyboard: buttons.map((row) => row.map((b) => ({ text: b.text, callback_data: b.data }))) } } : {}),
  });
  return r?.ok ? (r.result?.message_id ?? null) : null;
}

export async function tgAnswerCallback(id: string, text?: string): Promise<void> {
  await tg("answerCallbackQuery", { callback_query_id: id, ...(text ? { text } : {}) });
}

function who(conv: Conv): string {
  return `${conv.name || "Visitor"} on ${channelLabel(conv.channel)}`;
}

async function remember(messageId: number | null, conv: Conv, question: string) {
  if (!messageId) return;
  const ref: AlertRef = { convKey: conv.key, question: question.slice(0, 500) };
  await kvSet(`alert:${messageId}`, ref, 14 * 86400);
}

const takeoverButtons = (conv: Conv): TgButton[][] => [
  [
    { text: "Take over", data: `take:${conv.key}` },
    { text: "Hand back to bot", data: `back:${conv.key}` },
  ],
];

/** Alert about a lead / escalation. The owner answers by replying to this Telegram message. */
export async function alertOwner(conv: Conv, title: string, lines: string[], question: string): Promise<boolean> {
  const text = [
    title,
    "",
    ...lines.filter(Boolean),
    "",
    `Client: ${who(conv)}`,
    conv.contact ? `Contact: ${conv.contact}` : "",
    conv.page ? `Page: ${conv.page}` : "",
    "",
    "Reply to this message to answer the client directly.",
  ]
    .filter((l, i, arr) => l !== "" || arr[i - 1] !== "")
    .join("\n");
  const id = await tgSend(text, takeoverButtons(conv));
  await remember(id, conv, question);
  if (id) await bump("alerts");
  return id !== null;
}

/** While a human is handling a chat, every client message is forwarded here so the owner can reply to it. */
export async function forwardToOwner(conv: Conv, text: string): Promise<void> {
  const id = await tgSend(`${who(conv)}:\n${text}\n\n(Bot is paused on this chat. Reply to answer.)`, [
    [{ text: "Hand back to bot", data: `back:${conv.key}` }],
  ]);
  await remember(id, conv, text);
}
