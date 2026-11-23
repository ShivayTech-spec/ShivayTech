/**
 * Thumbs up / down on a bot answer: POST /api/chat/feedback
 * Put at: app/api/chat/feedback/route.ts
 */

import { NextResponse } from "next/server";
import { peekConv } from "@/lib/receptionist/brain";
import { bump, incr, listGet, listSet } from "@/lib/receptionist/store";


const CID = /^[A-Za-z0-9-]{16,64}$/;

export type FeedbackItem = { ts: number; vote: "up" | "down"; q: string; a: string };

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if ((await incr(`rl:fb:${ip}`, 60)) > 30) return NextResponse.json({ error: "Slow down." }, { status: 429 });

  const body = (await req.json().catch(() => null)) as { cid?: unknown; seq?: unknown; vote?: unknown } | null;
  const cid = typeof body?.cid === "string" && CID.test(body.cid) ? body.cid : null;
  const seq = Number(body?.seq);
  const vote = body?.vote === "up" || body?.vote === "down" ? body.vote : null;
  if (!cid || !vote || !Number.isFinite(seq)) return NextResponse.json({ error: "Bad request." }, { status: 400 });

  const conv = await peekConv(`web:${cid}`);
  const idx = conv ? conv.msgs.findIndex((m) => m.seq === seq && m.role === "assistant") : -1;
  if (!conv || idx < 0) return NextResponse.json({ ok: true });

  let q = "";
  for (let i = idx - 1; i >= 0; i--) {
    if (conv.msgs[i].role === "user") {
      q = conv.msgs[i].text;
      break;
    }
  }
  const list = await listGet<FeedbackItem>("feedback");
  list.push({ ts: Date.now(), vote, q: q.slice(0, 300), a: conv.msgs[idx].text.slice(0, 400) });
  await listSet("feedback", list.slice(-200));
  if (vote === "down") await bump("downvotes");
  return NextResponse.json({ ok: true });
}
