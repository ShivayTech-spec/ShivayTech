/**
 * Keeps the Instagram token alive: GET /api/cron/ig-refresh (runs daily, refreshes about every 10 days)
 * Put at: app/api/cron/ig-refresh/route.ts
 *
 * Env: CRON_SECRET
 */

import { NextResponse } from "next/server";
import { refreshInstagramToken } from "@/lib/receptionist/igtoken";
import { dayKey, setNX } from "@/lib/receptionist/store";
import { tgSend } from "@/lib/receptionist/telegram";

export const maxDuration = 30;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Forbidden", { status: 403 });
  }

  const r = await refreshInstagramToken();

  if (r.status === "failed" && (await setNX(`igrefresh-alert:${dayKey()}`, 172800))) {
    const left = r.expiresAt ? Math.floor((r.expiresAt - Date.now()) / 86400_000) : null;
    await tgSend(
      `Instagram token refresh failed: ${r.message}\n\n` +
        (left !== null ? `The current token has about ${left} day(s) left. ` : "") +
        "If it expires, Instagram replies will stop. Generate a new long-lived token in the Meta dashboard and paste it into INSTAGRAM_ACCESS_TOKEN."
    );
  }

  return NextResponse.json({ status: r.status, message: r.message });
}
