/**
 * Telegram control panel webhook: you reply to alerts here and the answer reaches the client.
 * Put at: app/api/telegram/route.ts
 *
 * Env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_WEBHOOK_SECRET
 */

import { NextResponse } from "next/server";
import { addMsg, loadConv, saveConv } from "@/lib/receptionist/brain";
import { deliverToClient } from "@/lib/receptionist/channels";
import { addTaught, getDynamicTaught, removeTaught } from "@/lib/receptionist/knowledge";
import { kvGet, kvSet, listGet, listSet, readStat } from "@/lib/receptionist/store";
import { channelLabel, tgAnswerCallback, tgSend } from "@/lib/receptionist/telegram";
import type { AlertRef, Channel, Lead } from "@/lib/receptionist/types";

export const maxDuration = 60;

type TgMessage = { message_id: number; chat: { id: number }; text?: string; reply_to_message?: { message_id: number } };
type TgUpdate = { message?: TgMessage; callback_query?: { id: string; data?: string; message?: TgMessage } };

const HUMAN_MINUTES = 30; // after you reply, the bot stays quiet on that chat for this long
const TAKEOVER_HOURS = 4;

const HELP = `Reply to any alert to answer that client. Your answer is delivered on their channel (website, WhatsApp or Instagram) and the bot stays quiet on that chat for ${HUMAN_MINUTES} minutes.

Commands
/leads  latest leads
/done <id>  mark a lead as contacted
/stats  today and yesterday
/learn  (as a reply to an alert you answered) save your answer so the bot can use it next time
/teach question | answer  add an approved answer
/kb  list taught answers
/forget <number>  remove a taught answer
/pause  (reply to an alert) bot stays quiet for ${TAKEOVER_HOURS} hours
/resume  (reply to an alert) hand the chat back to the bot`;

function splitKey(key: string): { channel: Channel; userId: string } | null {
  const i = key.indexOf(":");
  const channel = key.slice(0, i);
  if (channel !== "web" && channel !== "whatsapp" && channel !== "instagram") return null;
  return { channel, userId: key.slice(i + 1) };
}

async function setHuman(convKeyStr: string, ms: number): Promise<boolean> {
  const k = splitKey(convKeyStr);
  if (!k) return false;
  const conv = await loadConv(k.channel, k.userId);
  conv.humanUntil = ms > 0 ? Date.now() + ms : 0;
  await saveConv(conv);
  return true;
}

async function relayReply(replyToId: number, text: string) {
  const ref = await kvGet<AlertRef>(`alert:${replyToId}`);
  if (!ref) {
    await tgSend("I can't match that to a client chat (alerts are remembered for 14 days). Reply to a recent alert.");
    return;
  }
  const k = splitKey(ref.convKey);
  if (!k) return;
  const conv = await loadConv(k.channel, k.userId);
  const sent = await deliverToClient(conv, text);
  if (!sent.ok) {
    await tgSend(`Could not deliver to the client on ${channelLabel(conv.channel)}: ${sent.reason}.${sent.reason?.includes("24-hour") ? " Message them manually, the free reply window has closed." : ""}`);
    return;
  }
  addMsg(conv, "owner", text);
  conv.humanUntil = Date.now() + HUMAN_MINUTES * 60_000;
  await saveConv(conv);
  await kvSet(`alert:${replyToId}`, { ...ref, ownerAnswer: text }, 14 * 86400);
  await tgSend(`Sent to the client. Bot paused on this chat for ${HUMAN_MINUTES} minutes. Reply /learn to this alert to save your answer for the bot.`);
}

async function handleCommand(msg: TgMessage, text: string) {
  const [raw] = text.split(/\s+/);
  const cmd = raw.split("@")[0].toLowerCase();
  const arg = text.slice(raw.length).trim();
  const replyId = msg.reply_to_message?.message_id;

  switch (cmd) {
    case "/start":
    case "/help":
      return tgSend(HELP);

    case "/leads": {
      const leads = (await listGet<Lead>("leads")).slice(0, 8);
      if (!leads.length) return tgSend("No leads yet.");
      return tgSend(
        leads
          .map((l) => `${l.id} [${l.score.toUpperCase()}${l.status === "contacted" ? ", contacted" : ""}] ${l.name || "no name"} | ${l.contact || "no contact"} | ${l.service || l.details || ""} (${channelLabel(l.channel)})`)
          .join("\n\n")
      );
    }

    case "/done": {
      const leads = await listGet<Lead>("leads");
      const lead = leads.find((l) => l.id === arg);
      if (!lead) return tgSend("No lead with that id. Send /leads to see ids.");
      lead.status = "contacted";
      await listSet("leads", leads);
      return tgSend(`Marked ${lead.id} as contacted.`);
    }

    case "/stats": {
      const names: [string, string][] = [["web", "Website messages"], ["whatsapp", "WhatsApp messages"], ["instagram", "Instagram messages"], ["leads", "New leads"], ["alerts", "Alerts to you"], ["downvotes", "Thumbs down"]];
      const rows = await Promise.all(names.map(async ([n, label]) => `${label}: ${await readStat(n)} today, ${await readStat(n, 1)} yesterday`));
      return tgSend(rows.join("\n"));
    }

    case "/teach": {
      const [q, ...a] = arg.split("|");
      if (!q?.trim() || !a.join("|").trim()) return tgSend("Use: /teach question | answer");
      const n = await addTaught(q.trim(), a.join("|").trim());
      return tgSend(`Saved. The bot now knows ${n} taught answers.`);
    }

    case "/learn": {
      const ref = replyId ? await kvGet<AlertRef>(`alert:${replyId}`) : null;
      if (!ref?.ownerAnswer) return tgSend("Reply /learn to an alert that you already answered.");
      const n = await addTaught(ref.question, ref.ownerAnswer);
      return tgSend(`Saved. The bot will use your answer next time (${n} taught answers).`);
    }

    case "/kb": {
      const list = await getDynamicTaught();
      if (!list.length) return tgSend("Nothing taught yet. Use /teach or /learn.");
      return tgSend(list.map((x, i) => `${i + 1}. ${x.q.slice(0, 80)} -> ${x.a.slice(0, 80)}`).join("\n"));
    }

    case "/forget": {
      const gone = await removeTaught(Number(arg) - 1);
      return tgSend(gone ? `Removed: ${gone.q.slice(0, 80)}` : "No taught answer with that number. Send /kb.");
    }

    case "/pause":
    case "/resume": {
      const ref = replyId ? await kvGet<AlertRef>(`alert:${replyId}`) : null;
      if (!ref) return tgSend(`Reply ${cmd} to the alert of the chat you mean.`);
      const ok = await setHuman(ref.convKey, cmd === "/pause" ? TAKEOVER_HOURS * 3600_000 : 0);
      return tgSend(ok ? (cmd === "/pause" ? `Bot paused on that chat for ${TAKEOVER_HOURS} hours.` : "Handed back to the bot.") : "Could not find that chat.");
    }

    default:
      return tgSend("Unknown command. Send /help.");
  }
}

async function handleUpdate(update: TgUpdate) {
  const owner = process.env.TELEGRAM_CHAT_ID;

  if (update.callback_query) {
    const cq = update.callback_query;
    if (String(cq.message?.chat.id) !== owner) return;
    const [action, ...rest] = (cq.data || "").split(":");
    const key = rest.join(":");
    if (action === "take") {
      await setHuman(key, TAKEOVER_HOURS * 3600_000);
      await tgAnswerCallback(cq.id, `Bot paused for ${TAKEOVER_HOURS} hours. Reply to answer the client.`);
    } else if (action === "back") {
      await setHuman(key, 0);
      await tgAnswerCallback(cq.id, "Handed back to the bot.");
    } else {
      await tgAnswerCallback(cq.id);
    }
    return;
  }

  const msg = update.message;
  if (!msg || String(msg.chat.id) !== owner) return; // ignore everyone except you
  const text = msg.text?.trim();
  if (!text) return;

  if (text.startsWith("/")) {
    await handleCommand(msg, text);
  } else if (msg.reply_to_message) {
    await relayReply(msg.reply_to_message.message_id, text);
  } else {
    await tgSend("To answer a client, reply to their alert message. Send /help for commands.");
  }
}

export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || req.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return new Response("Forbidden", { status: 403 });
  }
  const update = (await req.json().catch(() => null)) as TgUpdate | null;
  if (update) {
    try {
      await handleUpdate(update);
    } catch (err) {
      console.error("[receptionist] telegram update failed", err);
    }
  }
  return NextResponse.json({ ok: true }); // always 200 so Telegram doesn't retry
}
