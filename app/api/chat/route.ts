/**
 * Website chat: POST /api/chat
 * Put at: app/api/chat/route.ts
 */

import { NextResponse } from "next/server";
import { handleClientMessage } from "@/lib/receptionist/brain";
import { aiConfigured } from "@/lib/receptionist/llm";
import { incr } from "@/lib/receptionist/store";

export const maxDuration = 60;

const CID = /^[A-Za-z0-9-]{16,64}$/;

export async function POST(req: Request) {
  if (!aiConfigured()) {
    return NextResponse.json({ error: "The assistant is not configured yet." }, { status: 500 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if ((await incr(`rl:web:${ip}`, 60)) > 20) {
    return NextResponse.json({ error: "You're sending messages very quickly. Please wait a moment and try again." }, { status: 429 });
  }

  const body = (await req.json().catch(() => null)) as { cid?: unknown; text?: unknown; page?: unknown; after?: unknown } | null;
  const cid = typeof body?.cid === "string" && CID.test(body.cid) ? body.cid : null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!cid || !text) return NextResponse.json({ error: "Please type a message." }, { status: 400 });
  const after = Number(body?.after) > 0 ? Number(body?.after) : 0;
  const page = typeof body?.page === "string" ? body.page.slice(0, 100) : undefined;

  try {
    const out = await handleClientMessage({ channel: "web", userId: cid, text, page });
    const msgs = out.conv ? out.conv.msgs.filter((m) => m.seq > after && m.role !== "user") : [];
    return NextResponse.json({
      reply: out.reply,
      msgs,
      chips: out.chips,
      handoff: out.handoff,
      lastSeq: out.conv ? out.conv.nextSeq - 1 : after,
    });
  } catch (err) {
    console.error("[receptionist] /api/chat failed", err);
    return NextResponse.json({ error: "Something went wrong. Please try again, or message us on WhatsApp." }, { status: 500 });
  }
}
