/**
 * Instagram long-lived token auto-refresh.
 * Put at: lib/receptionist/igtoken.ts
 *
 * Instagram tokens last 60 days. Meta lets you swap a token that is at least 24 hours old
 * (and not yet expired) for a new 60-day one. We keep the freshest token in Redis;
 * INSTAGRAM_ACCESS_TOKEN is only the starting point. If you ever paste a NEW token into
 * INSTAGRAM_ACCESS_TOKEN, it replaces the stored one automatically.
 */

import { kvGet, kvSet } from "./store";

type Stored = { token: string; seed: string; refreshedAt: number; expiresAt: number };

const KEY = "ig:token";
const MIN_AGE_MS = 10 * 86400_000; // refresh at most every 10 days: plenty of margin inside the 60-day life

const seedOf = (t: string | undefined) => (t ? t.slice(-12) : "");

async function freshestStored(): Promise<Stored | null> {
  const s = await kvGet<Stored>(KEY);
  const env = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (!s || !s.token) return null;
  if (env && s.seed !== seedOf(env)) return null; // env token was replaced by hand: start over from it
  return s;
}

/** The token to use for sending messages right now. */
export async function getInstagramToken(): Promise<string | undefined> {
  return (await freshestStored())?.token || process.env.INSTAGRAM_ACCESS_TOKEN;
}

export type RefreshResult = { status: "skipped" | "refreshed" | "failed"; message: string; expiresAt?: number };

export async function refreshInstagramToken(): Promise<RefreshResult> {
  const current = await getInstagramToken();
  if (!current) return { status: "skipped", message: "No Instagram token configured." };

  const stored = await freshestStored();
  if (stored && Date.now() - stored.refreshedAt < MIN_AGE_MS) {
    return { status: "skipped", message: "Refreshed recently.", expiresAt: stored.expiresAt };
  }

  try {
    const res = await fetch(
      `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(current)}`,
      { signal: AbortSignal.timeout(10000), cache: "no-store" }
    );
    const data = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      error?: { message?: string };
    };
    if (!res.ok || !data.access_token) {
      return { status: "failed", message: data.error?.message || `HTTP ${res.status}`, expiresAt: stored?.expiresAt };
    }
    const now = Date.now();
    const next: Stored = {
      token: data.access_token,
      seed: seedOf(process.env.INSTAGRAM_ACCESS_TOKEN),
      refreshedAt: now,
      expiresAt: now + (data.expires_in ?? 60 * 86400) * 1000,
    };
    await kvSet(KEY, next);
    return { status: "refreshed", message: "Token refreshed.", expiresAt: next.expiresAt };
  } catch (err) {
    return { status: "failed", message: String(err).slice(0, 200), expiresAt: stored?.expiresAt };
  }
}
