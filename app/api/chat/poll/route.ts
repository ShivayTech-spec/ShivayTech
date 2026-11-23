/**
 * Website chat polling: GET /api/chat/poll?cid=...&after=0[&all=1]
 * Returns new team-member / bot messages (and, with all=1, the whole history to restore a chat after reload).
 * Put at: app/api/chat/poll/route.ts
 */

import { NextResponse } from "next/server";
import { humanActive, peekConv } from "@/lib/receptionist/brain";
import { incr } from "@/lib/receptionist/store";


const CID = /^[A-Za-z0-9-]{16,64}$/;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const cid = u.searchParams.get("cid") || "";
  if (!CID.test(cid)) return NextResponse.json({ msgs: [], lastSeq: 0, human: false });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if ((await incr(`rl:poll:${ip}`, 60)) > 90) return NextResponse.json({ error: "Slow down." }, { status: 429 });

  const after = Number(u.searchParams.get("after")) > 0 ? Number(u.searchParams.get("after")) : 0;
  const all = u.searchParams.get("all") === "1";

  const conv = await peekConv(`web:${cid}`);
  if (!conv) return NextResponse.json({ msgs: [], lastSeq: 0, human: false });

  const msgs = conv.msgs.filter((m) => m.seq > after && (all || m.role !== "user"));
  return NextResponse.json(
    { msgs, lastSeq: conv.nextSeq - 1, human: humanActive(conv) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
