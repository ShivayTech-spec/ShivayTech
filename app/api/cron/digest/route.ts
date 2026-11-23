/**
 * Daily digest to your Telegram: GET /api/cron/digest (called by the cron in vercel.json)
 * Put at: app/api/cron/digest/route.ts
 *
 * Env: CRON_SECRET (Vercel sends it automatically as "Authorization: Bearer <CRON_SECRET>")
 */

import { NextResponse } from "next/server";
import { listGet, listSet, readStat } from "@/lib/receptionist/store";
import { channelLabel, tgSend } from "@/lib/receptionist/telegram";
import type { FeedbackItem } from "../../chat/feedback/route";
import type { Lead } from "@/lib/receptionist/types";

export const maxDuration = 60;

const DAY = 86400_000;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Forbidden", { status: 403 });
  }

  const now = Date.now();
  const leads = await listGet<Lead>("leads");
  const fresh = leads.filter((l) => now - l.createdAt < DAY);
  const stale = leads.filter((l) => l.status === "new" && now - l.createdAt >= DAY).slice(0, 5);

  const unanswered = (await listGet<{ q: string; ts: number }>("unanswered")).filter((u) => now - u.ts < DAY);
  const feedback = (await listGet<FeedbackItem>("feedback")).filter((f) => now - f.ts < DAY && f.vote === "down");

  const [web, wa, ig] = await Promise.all([readStat("web", 1), readStat("whatsapp", 1), readStat("instagram", 1)]);

  const lines: string[] = [
    "Daily digest",
    "",
    `Yesterday: ${web} website, ${wa} WhatsApp, ${ig} Instagram messages`,
    `New leads in the last 24h: ${fresh.length} (${fresh.filter((l) => l.score === "hot").length} hot, ${fresh.filter((l) => l.score === "warm").length} warm)`,
  ];

  if (stale.length) {
    lines.push("", "Still waiting for you (older than 24h, not marked contacted):");
    for (const l of stale) lines.push(`- ${l.id} [${l.score}] ${l.name || "no name"} | ${l.contact || "no contact"} (${channelLabel(l.channel)})`);
    lines.push("Use /done <id> once you have contacted them.");
  }
  if (unanswered.length) {
    lines.push("", "Questions the bot could not answer (teach it with /teach):");
    for (const u of unanswered.slice(-5)) lines.push(`- ${u.q.slice(0, 140)}`);
  }
  if (feedback.length) {
    lines.push("", `Answers visitors marked unhelpful: ${feedback.length}`);
    for (const f of feedback.slice(-3)) lines.push(`- Q: ${f.q.slice(0, 80)} | A: ${f.a.slice(0, 100)}`);
  }

  await tgSend(lines.join("\n"));
  await listSet("unanswered", []); // reported, start fresh
  return NextResponse.json({ ok: true });
}
