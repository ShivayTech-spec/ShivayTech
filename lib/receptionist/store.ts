/**
 * Tiny key-value layer over the Upstash Redis REST API (no npm dependency).
 * Without Redis env vars it falls back to server memory: fine for local testing,
 * NOT reliable in production (serverless instances don't share memory).
 *
 * Env: UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (or KV_REST_API_URL + KV_REST_API_TOKEN)
 */

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
export const hasRedis = Boolean(URL_ && TOKEN);

type MemEntry = { v: string; exp: number };
const mem = new Map<string, MemEntry>();
let warned = false;

function warnOnce() {
  if (warned) return;
  warned = true;
  console.warn("[receptionist] Redis is not configured: using temporary in-memory storage. Add Upstash Redis env vars for production.");
}

async function cmd(args: (string | number)[]): Promise<unknown> {
  const res = await fetch(URL_ as string, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  const data = (await res.json()) as { result?: unknown; error?: string };
  if (!res.ok || data.error) throw new Error(data.error || `redis ${res.status}`);
  return data.result;
}

function memGet(key: string): string | null {
  const e = mem.get(key);
  if (!e) return null;
  if (e.exp && e.exp < Date.now()) {
    mem.delete(key);
    return null;
  }
  return e.v;
}

export async function rawGet(key: string): Promise<string | null> {
  if (!hasRedis) {
    warnOnce();
    return memGet(key);
  }
  const r = await cmd(["GET", key]);
  return typeof r === "string" ? r : null;
}

export async function rawSet(key: string, value: string, ttlSec?: number): Promise<void> {
  if (!hasRedis) {
    warnOnce();
    mem.set(key, { v: value, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 });
    return;
  }
  await (ttlSec ? cmd(["SET", key, value, "EX", ttlSec]) : cmd(["SET", key, value]));
}

export async function kvGet<T>(key: string): Promise<T | null> {
  const s = await rawGet(key);
  if (s == null) return null;
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}

export async function kvSet(key: string, value: unknown, ttlSec?: number): Promise<void> {
  await rawSet(key, JSON.stringify(value), ttlSec);
}

/** Atomic counter with expiry (used for rate limits and stats). */
export async function incr(key: string, ttlSec: number): Promise<number> {
  if (!hasRedis) {
    warnOnce();
    const cur = Number(memGet(key) ?? 0) + 1;
    const old = mem.get(key);
    mem.set(key, { v: String(cur), exp: old?.exp || Date.now() + ttlSec * 1000 });
    return cur;
  }
  const n = Number(await cmd(["INCR", key]));
  if (n === 1) await cmd(["EXPIRE", key, ttlSec]);
  return n;
}

/** True only for the first caller within the TTL (used to dedupe webhook retries and one-time alerts). */
export async function setNX(key: string, ttlSec: number): Promise<boolean> {
  if (!hasRedis) {
    warnOnce();
    if (memGet(key) !== null) return false;
    mem.set(key, { v: "1", exp: Date.now() + ttlSec * 1000 });
    return true;
  }
  const r = await cmd(["SET", key, "1", "NX", "EX", ttlSec]);
  return r === "OK";
}

export async function getCount(key: string): Promise<number> {
  return Number((await rawGet(key)) ?? 0) || 0;
}

/** Whole-list helpers (lists here are small: leads, taught answers, feedback). */
export async function listGet<T>(key: string): Promise<T[]> {
  return (await kvGet<T[]>(key)) ?? [];
}
export async function listSet<T>(key: string, items: T[]): Promise<void> {
  await kvSet(key, items);
}

/* ── daily stats (days are IST) ── */

export const dayKey = (offsetDays = 0) =>
  new Date(Date.now() + 5.5 * 3600e3 - offsetDays * 86400e3).toISOString().slice(0, 10);

export async function bump(name: string): Promise<void> {
  try {
    await incr(`stat:${dayKey()}:${name}`, 40 * 86400);
  } catch {
    /* stats must never break a chat */
  }
}

export const readStat = (name: string, offsetDays = 0) => getCount(`stat:${dayKey(offsetDays)}:${name}`);
