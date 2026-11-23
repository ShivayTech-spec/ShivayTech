/**
 * The receptionist brain. Website chat, WhatsApp and Instagram all call handleClientMessage().
 * Put at: lib/receptionist/brain.ts
 *
 * Env: ANTHROPIC_API_KEY, ANTHROPIC_MODEL (optional), DAILY_MESSAGE_CAP (optional), LEADS_WEBHOOK_URL (optional)
 */

import { buildSystemPrompt, getTaught } from "./knowledge";
import { bump, dayKey, incr, kvGet, kvSet, listGet, listSet, setNX } from "./store";
import { alertOwner, channelLabel, forwardToOwner, tgSend } from "./telegram";
import type { Channel, Conv, ConvMsg, Lead, Role, Score } from "./types";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5"; // fast and cheap; use a bigger model for deeper answers
const MAX_CHARS = 800;
const DAILY_CAP = Number(process.env.DAILY_MESSAGE_CAP) || 1500; // hard stop on total bot messages per day (protects your API bill)
const PER_CHAT_DAILY_CAP = 80;
const CONV_TTL = 60 * 86400;

const BUSY = "Our assistant is very busy right now. Please message the team directly and they will help you.";
const TROUBLE = "Sorry, I'm having trouble right now. I've let the team know and they will get back to you.";
const MEDIA_REPLY =
  "Thanks for sending that. I can only read text messages, so I've passed it to the team and they will take a look. You can also type your question here.";

export type BrainInput = { channel: Channel; userId: string; text: string; page?: string; name?: string };
export type BrainOutput = { reply: string | null; chips: string[]; handoff: boolean; conv: Conv | null };

/* ── conversation storage ── */

export const convKey = (channel: Channel, userId: string) => `${channel}:${userId}`;
const redisKey = (key: string) => `conv:${key}`;

export async function peekConv(key: string): Promise<Conv | null> {
  return kvGet<Conv>(redisKey(key));
}

export async function loadConv(channel: Channel, userId: string): Promise<Conv> {
  const key = convKey(channel, userId);
  const found = await peekConv(key);
  if (found) return found;
  const now = Date.now();
  return {
    key,
    channel,
    userId,
    contact: channel === "whatsapp" ? `+${userId}` : undefined,
    humanUntil: 0,
    msgs: [],
    nextSeq: 1,
    alerts: 0,
    createdAt: now,
    lastAt: now,
  };
}

export async function saveConv(conv: Conv): Promise<void> {
  conv.lastAt = Date.now();
  conv.msgs = conv.msgs.slice(-80);
  await kvSet(redisKey(conv.key), conv, CONV_TTL);
}

export function addMsg(conv: Conv, role: Role, text: string): ConvMsg {
  const m: ConvMsg = { seq: conv.nextSeq++, role, text, ts: Date.now() };
  conv.msgs.push(m);
  return m;
}

export const humanActive = (conv: Conv) => Date.now() < conv.humanUntil;

/* ── Claude ── */

type Block =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> };
type ApiMsg = { role: "user" | "assistant"; content: string | unknown[] };

const TOOLS = [
  {
    name: "notify_owner",
    description:
      "Send an instant alert to the business owner. Use it when a visitor asks for a human or a call, asks about pricing or timelines, complains, or asks something you cannot answer from the facts you have.",
    input_schema: {
      type: "object",
      properties: {
        reason: {
          type: "string",
          enum: ["human_requested", "pricing", "timeline", "meeting", "complaint", "unknown_answer", "other"],
        },
        summary: { type: "string", description: "One or two sentences: what the visitor wants or asked." },
      },
      required: ["reason", "summary"],
    },
  },
  {
    name: "save_lead",
    description:
      "Save a prospect to the owner's lead list and alert the owner. Call it once you have the visitor's name and a way to reach them. Call it again if you learn more.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string" },
        contact: { type: "string", description: "WhatsApp number, phone or email. Leave empty on WhatsApp, the number is known." },
        service: { type: "string", description: "Which service they are interested in." },
        budget: { type: "string", description: "Only if the visitor said it." },
        timeline: { type: "string", description: "Only if the visitor said it." },
        details: { type: "string", description: "A short summary of what they need." },
        score: { type: "string", enum: ["hot", "warm", "cold"] },
      },
      required: ["score", "details"],
    },
  },
];

async function callClaude(system: string, messages: ApiMsg[]): Promise<{ content: Block[]; stop_reason: string }> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY as string,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({ model: MODEL, max_tokens: 400, system, tools: TOOLS, messages }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!r.ok) throw new Error(`anthropic ${r.status}: ${await r.text()}`);
  return (await r.json()) as { content: Block[]; stop_reason: string };
}

function toApi(conv: Conv): ApiMsg[] {
  const out: { role: "user" | "assistant"; content: string }[] = [];
  for (const m of conv.msgs.slice(-24)) {
    const role = m.role === "user" ? "user" : "assistant";
    const text = m.role === "owner" ? `[Team member replied] ${m.text}` : m.text;
    const last = out[out.length - 1];
    if (last && last.role === role) last.content += `\n${text}`;
    else out.push({ role, content: text });
  }
  while (out.length && out[0].role !== "user") out.shift(); // the API needs a user turn first
  return out;
}

function splitChips(text: string): { text: string; chips: string[] } {
  const m = text.match(/\n?\s*CHIPS:\s*(.+)$/im);
  if (!m) return { text: text.trim(), chips: [] };
  const chips = m[1]
    .split("|")
    .map((c) => c.trim().replace(/^["']|["']$/g, ""))
    .filter((c) => c && c.length <= 28)
    .slice(0, 3);
  return { text: text.slice(0, m.index).trim(), chips };
}

const s = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const rank: Record<Score, number> = { cold: 0, warm: 1, hot: 2 };

/* ── tools ── */

async function postLeadWebhook(lead: Lead, conv: Conv) {
  const url = process.env.LEADS_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...lead, channel: channelLabel(conv.channel), clientName: conv.name, createdAt: new Date(lead.createdAt).toISOString() }),
      signal: AbortSignal.timeout(6000),
    });
  } catch (err) {
    console.error("[receptionist] lead webhook failed", err);
  }
}

async function runNotify(conv: Conv, input: Record<string, unknown>, question: string): Promise<string> {
  if (conv.alerts >= 6) return "The team was already alerted several times for this chat. Just reassure the visitor.";
  conv.alerts += 1;
  const reason = s(input.reason, 40) || "other";
  const summary = s(input.summary, 400);
  if (reason === "unknown_answer") {
    const list = await listGet<{ q: string; ts: number }>("unanswered");
    list.push({ q: summary || question, ts: Date.now() });
    await listSet("unanswered", list.slice(-100));
  }
  const ok = await alertOwner(conv, `Needs you: ${reason.replace(/_/g, " ")}`, [summary], question);
  return ok
    ? "Owner alerted. Tell the visitor the team will get back to them."
    : "Could not alert the team automatically. Ask the visitor to message the team on WhatsApp.";
}

async function runSaveLead(conv: Conv, input: Record<string, unknown>, question: string): Promise<string> {
  const scoreIn = s(input.score, 10);
  const score: Score = scoreIn === "hot" || scoreIn === "warm" || scoreIn === "cold" ? scoreIn : "warm";

  const leads = await listGet<Lead>("leads");
  let lead = leads.find((l) => l.convKey === conv.key);
  const isNew = !lead;
  if (!lead) {
    lead = { id: Math.random().toString(36).slice(2, 8), convKey: conv.key, channel: conv.channel, score, status: "new", createdAt: Date.now() };
    leads.unshift(lead);
  }
  const prevScore = lead.score;
  const set = <K extends "name" | "contact" | "service" | "budget" | "timeline" | "details">(k: K, v: string) => {
    if (v) lead![k] = v;
  };
  set("name", s(input.name, 80));
  set("contact", s(input.contact, 120) || conv.contact || "");
  set("service", s(input.service, 120));
  set("budget", s(input.budget, 80));
  set("timeline", s(input.timeline, 80));
  set("details", s(input.details, 400));
  lead.score = score;
  if (lead.name) conv.name = lead.name;
  if (lead.contact) conv.contact = lead.contact;
  await listSet("leads", leads.slice(0, 300));

  if (isNew || rank[score] > rank[prevScore]) {
    await bump("leads");
    await alertOwner(
      conv,
      `${score.toUpperCase()} lead (id ${lead.id})`,
      [
        lead.service ? `Service: ${lead.service}` : "",
        lead.budget ? `Budget: ${lead.budget}` : "",
        lead.timeline ? `Timeline: ${lead.timeline}` : "",
        lead.details ? `Needs: ${lead.details}` : "",
      ],
      question
    );
    await postLeadWebhook(lead, conv);
  }
  return "Lead saved and owner alerted. Tell the visitor the team will contact them.";
}

/* ── main entry ── */

export async function handleClientMessage(inp: BrainInput): Promise<BrainOutput> {
  const text = inp.text.trim().slice(0, MAX_CHARS);
  if (!text) return { reply: null, chips: [], handoff: false, conv: null };
  const day = dayKey();

  if ((await incr(`cap:${day}`, 172800)) > DAILY_CAP) {
    if (await setNX(`capalert:${day}`, 172800)) await tgSend(`The bot hit today's message limit (${DAILY_CAP}) and stopped answering. Raise DAILY_MESSAGE_CAP if this is real traffic.`);
    return { reply: BUSY, chips: [], handoff: false, conv: null };
  }
  const key = convKey(inp.channel, inp.userId);
  if ((await incr(`convcap:${key}:${day}`, 172800)) > PER_CHAT_DAILY_CAP) {
    return { reply: BUSY, chips: [], handoff: false, conv: null };
  }

  const conv = await loadConv(inp.channel, inp.userId);
  if (inp.name && !conv.name) conv.name = inp.name.slice(0, 80);
  if (inp.page) conv.page = inp.page.slice(0, 100);
  addMsg(conv, "user", text);
  await bump(inp.channel);

  // A human is handling this chat: stay silent and forward the message to the owner.
  if (humanActive(conv)) {
    await forwardToOwner(conv, text);
    await saveConv(conv);
    return { reply: null, chips: [], handoff: true, conv };
  }

  const system = buildSystemPrompt({ channel: conv.channel, page: conv.page, taught: await getTaught() });
  const convo: ApiMsg[] = toApi(conv);
  let reply = "";
  let alerted = false;

  try {
    for (let round = 0; round < 4; round++) {
      const data = await callClaude(system, convo);
      const out = data.content
        .filter((b): b is Extract<Block, { type: "text" }> => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      if (out) reply = out;
      if (data.stop_reason !== "tool_use") break;

      convo.push({ role: "assistant", content: data.content });
      const results: unknown[] = [];
      for (const b of data.content) {
        if (b.type !== "tool_use") continue;
        let res = "Unknown tool.";
        if (b.name === "notify_owner") {
          res = await runNotify(conv, b.input, text);
          alerted = true;
        } else if (b.name === "save_lead") {
          res = await runSaveLead(conv, b.input, text);
          alerted = true;
        }
        results.push({ type: "tool_result", tool_use_id: b.id, content: res });
      }
      convo.push({ role: "user", content: results });
    }
  } catch (err) {
    console.error("[receptionist] brain failed", err);
    if (await setNX("erralert", 3600)) await tgSend(`The assistant hit an error and could not answer a client. Check your server logs.\n\n${String(err).slice(0, 300)}`);
    addMsg(conv, "assistant", TROUBLE);
    await saveConv(conv);
    return { reply: TROUBLE, chips: [], handoff: false, conv };
  }

  const parsed = splitChips(reply || (alerted ? "Thanks, I've passed this to the team and they will get back to you." : "Thanks for your message. Our team will get back to you shortly."));
  addMsg(conv, "assistant", parsed.text);
  await saveConv(conv);
  return { reply: parsed.text, chips: parsed.chips, handoff: false, conv };
}

/** Voice notes, images, locations and so on: the bot can't read them, so the owner gets them. */
export async function handleNonText(inp: { channel: Channel; userId: string; kind: string; name?: string }): Promise<BrainOutput> {
  const conv = await loadConv(inp.channel, inp.userId);
  if (inp.name && !conv.name) conv.name = inp.name.slice(0, 80);
  addMsg(conv, "user", `[sent a ${inp.kind}]`);
  await bump(inp.channel);
  if (humanActive(conv)) {
    await forwardToOwner(conv, `[sent a ${inp.kind}]`);
    await saveConv(conv);
    return { reply: null, chips: [], handoff: true, conv };
  }
  if (conv.alerts < 6) {
    conv.alerts += 1;
    await alertOwner(conv, `Client sent a ${inp.kind}`, ["The bot can only read text. Open the chat in the app to see it."], `[sent a ${inp.kind}]`);
  }
  addMsg(conv, "assistant", MEDIA_REPLY);
  await saveConv(conv);
  return { reply: MEDIA_REPLY, chips: [], handoff: false, conv };
}
